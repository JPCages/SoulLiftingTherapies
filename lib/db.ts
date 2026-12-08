import {randomBytes} from 'node:crypto';
import {applyEmmaFeedback,EMMA_FEEDBACK_KEY,applyPhoneBanners,PHONE_BANNERS_KEY} from './emma-feedback';
import {Pool,type PoolClient} from 'pg';
import {durationFromTreatment,type Busy} from './diary';
import {withDefaults,type SiteContent} from './site-content';
import {applyLaunchLayout,LAUNCH_LAYOUT_KEY} from './launch-layout';
import {summariseChange,HISTORY_KEEP} from './content-history';

const globalDb=globalThis as unknown as {soulPool?:Pool};
// Decide SSL from the connection string, not NODE_ENV: local, and Railway's
// internal (*.railway.internal) hosts, speak plain TCP; public managed hosts need SSL.
function sslFor(url:string):false|{rejectUnauthorized:boolean}{
  if(/[?&]sslmode=disable/.test(url))return false;
  if(/@(localhost|127\.0\.0\.1|\[::1\]|[^/]*\.railway\.internal)/.test(url))return false;
  return {rejectUnauthorized:false};
}
export function pool(){if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL is not configured');return globalDb.soulPool??=new Pool({connectionString:process.env.DATABASE_URL,ssl:sslFor(process.env.DATABASE_URL)})}

// Schema setup runs once per process. Without this, two concurrent requests against a
// cold database race on CREATE TABLE IF NOT EXISTS and Postgres raises a duplicate-key
// error on pg_type. A failed attempt is forgotten so the next request can retry.
const schemaReady=new Map<string,Promise<void>>();
export function once(key:string,fn:()=>Promise<void>):Promise<void>{
  let p=schemaReady.get(key);
  if(!p){ p=fn().catch(e=>{schemaReady.delete(key);throw e}); schemaReady.set(key,p) }
  return p;
}

function ready(){return once('site_content',async()=>{await pool().query('CREATE TABLE IF NOT EXISTS site_content (id INTEGER PRIMARY KEY, content JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())')})}
// One-off: apply the launch photo choices to the stored content the first time
// this version runs against a database (see lib/launch-layout.ts). Runs once per
// database (marker in app_settings) and only fills gaps, inside one transaction.
function launchLayoutReady(){return once('launch_layout',async()=>{
  await ready();await settingsReady();
  const db=await pool().connect();
  try{
    await db.query('BEGIN');
    const done=await db.query('SELECT 1 FROM app_settings WHERE key=$1',[LAUNCH_LAYOUT_KEY]);
    if(!done.rowCount){
      const {rows}=await db.query('SELECT content FROM site_content WHERE id=1 FOR UPDATE');
      const next=rows[0]?.content?applyLaunchLayout(rows[0].content):null;
      if(next)await db.query('UPDATE site_content SET content=$1,updated_at=NOW() WHERE id=1',[JSON.stringify(next)]);
      await db.query('INSERT INTO app_settings(key,value) VALUES($1,$2) ON CONFLICT(key) DO NOTHING',[LAUNCH_LAYOUT_KEY,next?'applied':'nothing to change']);
    }
    // Emma's feedback of 30 Nov 2026 (lib/emma-feedback.ts), once, the same way.
    const fb=await db.query('SELECT 1 FROM app_settings WHERE key=$1',[EMMA_FEEDBACK_KEY]);
    if(!fb.rowCount){
      const {rows}=await db.query('SELECT content FROM site_content WHERE id=1 FOR UPDATE');
      const next=rows[0]?.content?applyEmmaFeedback(rows[0].content):null;
      if(next)await db.query('UPDATE site_content SET content=$1,updated_at=NOW() WHERE id=1',[JSON.stringify(next)]);
      await db.query('INSERT INTO app_settings(key,value) VALUES($1,$2) ON CONFLICT(key) DO NOTHING',[EMMA_FEEDBACK_KEY,next?'applied':'nothing to change']);
    }
    const pb=await db.query('SELECT 1 FROM app_settings WHERE key=$1',[PHONE_BANNERS_KEY]);
    if(!pb.rowCount){
      const {rows}=await db.query('SELECT content FROM site_content WHERE id=1 FOR UPDATE');
      const next=rows[0]?.content?applyPhoneBanners(rows[0].content):null;
      if(next)await db.query('UPDATE site_content SET content=$1,updated_at=NOW() WHERE id=1',[JSON.stringify(next)]);
      await db.query('INSERT INTO app_settings(key,value) VALUES($1,$2) ON CONFLICT(key) DO NOTHING',[PHONE_BANNERS_KEY,next?'applied':'nothing to change']);
    }
    await db.query('COMMIT');
  }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}
  finally{db.release()}
})}
export async function readSiteContent():Promise<SiteContent>{if(!process.env.DATABASE_URL)return withDefaults();await ready();await launchLayoutReady().catch(e=>console.error('launch layout not applied',e));const {rows}=await pool().query('SELECT content FROM site_content WHERE id=1');return withDefaults(rows[0]?.content)}
// Every publish keeps the version it replaced (last HISTORY_KEEP), so Emma can undo.
function historyReady(){return once('site_content_history',async()=>{await pool().query('CREATE TABLE IF NOT EXISTS site_content_history (id SERIAL PRIMARY KEY, content JSONB NOT NULL, summary TEXT NOT NULL, saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW())')})}
export async function writeSiteContent(content:SiteContent,label?:string){
  await ready();await historyReady();
  const db=await pool().connect();
  try{
    await db.query('BEGIN');
    const {rows}=await db.query('SELECT content FROM site_content WHERE id=1 FOR UPDATE');
    const before=rows[0]?.content as Record<string,unknown>|undefined;
    const changed=summariseChange(before,content as unknown as Record<string,unknown>);
    const summary=label??changed;
    if(before&&changed!=='No changes'){
      await db.query('INSERT INTO site_content_history(content,summary) VALUES($1,$2)',[JSON.stringify(before),summary]);
      await db.query('DELETE FROM site_content_history WHERE id NOT IN (SELECT id FROM site_content_history ORDER BY id DESC LIMIT $1)',[HISTORY_KEEP]);
    }
    await db.query('INSERT INTO site_content(id,content,updated_at) VALUES(1,$1,NOW()) ON CONFLICT(id) DO UPDATE SET content=EXCLUDED.content,updated_at=NOW()',[JSON.stringify(content)]);
    await db.query('COMMIT');
  }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}
  finally{db.release()}
}
export type ContentVersion={id:number;summary:string;saved_at:string};
export async function listContentHistory():Promise<ContentVersion[]>{
  await historyReady();
  const {rows}=await pool().query('SELECT id,summary,saved_at FROM site_content_history ORDER BY id DESC LIMIT $1',[HISTORY_KEEP]);
  return rows as ContentVersion[];
}
// Put back the version saved before change `id`. The version being replaced is
// itself kept, so an undo can be undone.
export async function restoreContentVersion(id:number):Promise<boolean>{
  await historyReady();
  const {rows}=await pool().query('SELECT content,summary FROM site_content_history WHERE id=$1',[id]);
  if(!rows[0])return false;
  await writeSiteContent(rows[0].content as SiteContent,`Undo: ${String(rows[0].summary).replace(/^Changed /,'').replace(/^Undo: /,'')}`);
  return true;
}

// --- Image store (kept out of the SiteContent JSON so public pages stay light) ---
function imagesReady(){return once('images',async()=>{await pool().query('CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BYTEA NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())')})}
export async function saveImage(id:string,mime:string,data:Buffer){await imagesReady();await pool().query('INSERT INTO images(id,mime,data) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET mime=EXCLUDED.mime,data=EXCLUDED.data',[id,mime,data])}
export async function readImage(id:string):Promise<{mime:string;data:Buffer}|null>{if(!process.env.DATABASE_URL)return null;await imagesReady();const {rows}=await pool().query('SELECT mime,data FROM images WHERE id=$1',[id]);return rows[0]?{mime:rows[0].mime,data:rows[0].data as Buffer}:null}

// --- Customer accounts ---
export type Customer={id:number;name:string;email:string;password_hash:string;created_at:string};
function customersReady(){return once('customers',async()=>{
  await pool().query('CREATE TABLE IF NOT EXISTS customers (id SERIAL PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
  // Added Dec 2026: when the customer agreed to the published terms and privacy policy.
  await pool().query('ALTER TABLE customers ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ');
})}
export async function createCustomer(name:string,email:string,passwordHash:string,agreedToTerms=false):Promise<Customer>{
  await customersReady();
  const {rows}=await pool().query('INSERT INTO customers(name,email,password_hash,terms_accepted_at) VALUES($1,$2,$3,CASE WHEN $4 THEN NOW() END) RETURNING *',[name,email.toLowerCase(),passwordHash,agreedToTerms]);
  return rows[0] as Customer;
}
export async function getCustomerByEmail(email:string):Promise<Customer|null>{
  await customersReady();
  const {rows}=await pool().query('SELECT * FROM customers WHERE email=$1',[email.toLowerCase()]);
  return (rows[0] as Customer)??null;
}
export async function getCustomerById(id:number):Promise<Customer|null>{
  await customersReady();
  const {rows}=await pool().query('SELECT * FROM customers WHERE id=$1',[id]);
  return (rows[0] as Customer)??null;
}

// A customer deletes their own account. Their login, points and account go;
// bookings they made while signed in stay as anonymous records (no name, email,
// phone or notes) so the salon's books still add up. Emma's own client record,
// if she had one, is her business record and is only unlinked. Refused while an
// appointment is still coming up, so nobody is left with a booking nobody can trace.
export async function deleteCustomerAccount(id:number):Promise<{ok:true;name:string;email:string}|{ok:false;upcoming:string}>{
  await customersReady();await bookingsReady();await pointsReady();
  const q=await pool().connect();
  try{
    await q.query('BEGIN');
    const {rows:[c]}=await q.query('SELECT name,email FROM customers WHERE id=$1 FOR UPDATE',[id]);
    if(!c){await q.query('ROLLBACK');return {ok:true,name:'',email:''}}
    const {rows:up}=await q.query("SELECT appointment_at FROM booking_requests WHERE customer_id=$1 AND appointment_at>NOW() AND (status='confirmed' OR (status='held' AND hold_until>NOW())) ORDER BY appointment_at LIMIT 1",[id]);
    if(up[0]){await q.query('ROLLBACK');return {ok:false,upcoming:new Date(up[0].appointment_at).toISOString()}}
    await q.query(`UPDATE booking_requests SET customer_id=NULL,name='Deleted customer',email=NULL,phone='',notes=NULL,
      preferences='Removed at the customer''s request',deposit_token=NULL WHERE customer_id=$1`,[id]);
    await q.query('DELETE FROM customers WHERE id=$1',[id]); // points go with it (ON DELETE CASCADE); courses and client records are unlinked
    await q.query('COMMIT');
    return {ok:true,name:c.name,email:c.email};
  }catch(e){await q.query('ROLLBACK').catch(()=>{});throw e}
  finally{q.release()}
}

// --- Loyalty points ledger (balance = sum of events; redemptions are negative) ---
export type PointEvent={id:number;customer_id:number;points:number;reason:string;amount_pennies:number|null;created_at:string};
function pointsReady(){return once('point_events',async()=>{await customersReady();await pool().query('CREATE TABLE IF NOT EXISTS point_events (id SERIAL PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE, points INTEGER NOT NULL, reason TEXT NOT NULL, amount_pennies INTEGER, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())')})}
export async function recordPointEvent(customerId:number,points:number,reason:string,amountPennies:number|null=null){
  await pointsReady();
  await pool().query('INSERT INTO point_events(customer_id,points,reason,amount_pennies) VALUES($1,$2,$3,$4)',[customerId,points,reason,amountPennies]);
}
export async function getPointsBalance(customerId:number):Promise<number>{
  await pointsReady();
  const {rows}=await pool().query('SELECT COALESCE(SUM(points),0)::int AS balance FROM point_events WHERE customer_id=$1',[customerId]);
  return rows[0]?.balance??0;
}
export async function getPointHistory(customerId:number):Promise<PointEvent[]>{
  await pointsReady();
  const {rows}=await pool().query('SELECT * FROM point_events WHERE customer_id=$1 ORDER BY created_at DESC LIMIT 50',[customerId]);
  return rows as PointEvent[];
}
export type CustomerWithPoints=Customer&{balance:number;total_spent_pennies:number};
export async function listCustomersWithPoints():Promise<CustomerWithPoints[]>{
  await pointsReady();
  const {rows}=await pool().query(`SELECT c.*, COALESCE(SUM(pe.points),0)::int AS balance, COALESCE(SUM(pe.amount_pennies),0)::int AS total_spent_pennies
    FROM customers c LEFT JOIN point_events pe ON pe.customer_id=c.id
    GROUP BY c.id ORDER BY c.created_at DESC`);
  return rows as CustomerWithPoints[];
}

// --- Emma's client list (imported from Fresha; these are NOT app accounts) ---
// A client is a contact record Emma owns. When someone registers on the app with a
// matching email, the two are linked so their history and points follow them in.
export type Client={id:number;fresha_id:string|null;first_name:string;last_name:string;full_name:string;phone:string|null;email:string|null;accepts_marketing:boolean;accepts_sms:boolean;fresha_added:string|null;source:string|null;notes:string|null;customer_id:number|null;created_at:string};
function clientsReady(){ return once('clients',async()=>{
  await customersReady(); // clients.customer_id references customers(id)
  await pool().query(`CREATE TABLE IF NOT EXISTS clients (
    id SERIAL PRIMARY KEY,
    fresha_id TEXT UNIQUE,
    first_name TEXT NOT NULL DEFAULT '',
    last_name TEXT NOT NULL DEFAULT '',
    full_name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    accepts_marketing BOOLEAN NOT NULL DEFAULT FALSE,
    accepts_sms BOOLEAN NOT NULL DEFAULT FALSE,
    fresha_added DATE,
    source TEXT,
    notes TEXT,
    customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  await pool().query('CREATE INDEX IF NOT EXISTS clients_email_idx ON clients (lower(email))');
  await pool().query('CREATE INDEX IF NOT EXISTS clients_phone_idx ON clients (phone)');
})}
export type ClientInput=Omit<Client,'id'|'created_at'|'customer_id'|'notes'>&{notes?:string|null};
export async function upsertClient(c:ClientInput):Promise<'inserted'|'updated'>{
  await clientsReady();
  const {rows}=await pool().query(
    `INSERT INTO clients (fresha_id,first_name,last_name,full_name,phone,email,accepts_marketing,accepts_sms,fresha_added,source,notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NULLIF($9,'')::date,$10,$11)
     ON CONFLICT (fresha_id) DO UPDATE SET
       first_name=EXCLUDED.first_name,last_name=EXCLUDED.last_name,full_name=EXCLUDED.full_name,
       phone=EXCLUDED.phone,email=EXCLUDED.email,accepts_marketing=EXCLUDED.accepts_marketing,
       accepts_sms=EXCLUDED.accepts_sms,fresha_added=EXCLUDED.fresha_added,source=EXCLUDED.source
     RETURNING (xmax=0) AS inserted`,
    [c.fresha_id,c.first_name,c.last_name,c.full_name,c.phone,c.email,c.accepts_marketing,c.accepts_sms,c.fresha_added??'',c.source,c.notes??null]);
  return rows[0]?.inserted?'inserted':'updated';
}
export type ClientRow=Client&{customer_name:string|null};
export async function listClients(search=''):Promise<ClientRow[]>{
  await clientsReady();
  const like=`%${search.trim().toLowerCase()}%`;
  const {rows}=await pool().query(
    `SELECT cl.*, cu.name AS customer_name FROM clients cl LEFT JOIN customers cu ON cu.id=cl.customer_id
     ${search.trim()?`WHERE lower(cl.full_name) LIKE $1 OR lower(coalesce(cl.email,'')) LIKE $1 OR coalesce(cl.phone,'') LIKE $1`:''}
     ORDER BY cl.full_name LIMIT 500`, search.trim()?[like]:[]);
  return rows as ClientRow[];
}
export async function countClients():Promise<{total:number;linked:number;withEmail:number;marketing:number}>{
  await clientsReady();
  const {rows}=await pool().query(`SELECT count(*)::int AS total,
    count(customer_id)::int AS linked,
    count(nullif(coalesce(email,''),''))::int AS "withEmail",
    count(*) FILTER (WHERE accepts_marketing)::int AS marketing FROM clients`);
  return rows[0] as {total:number;linked:number;withEmail:number;marketing:number};
}
export async function setClientCustomer(clientId:number,customerId:number|null){
  await clientsReady();
  await pool().query('UPDATE clients SET customer_id=$2 WHERE id=$1',[clientId,customerId]);
}
// Called when someone registers: adopt the matching client record, if there is one.
export async function linkClientByEmail(email:string,customerId:number):Promise<boolean>{
  if(!process.env.DATABASE_URL)return false;
  await clientsReady();
  const {rowCount}=await pool().query(
    'UPDATE clients SET customer_id=$2 WHERE customer_id IS NULL AND lower(email)=lower($1)',[email,customerId]);
  return (rowCount??0)>0;
}

// --- Booking requests (Fresha stays the diary; the app only asks) ---
// 'held': booked online, slot kept while they pay the deposit. 'cancelled': Emma cancelled it.
export type BookingStatus='new'|'offered'|'confirmed'|'declined'|'held'|'cancelled';
export type BookingRequest={id:number;name:string;email:string|null;phone:string;treatment:string;location:string;preferences:string;notes:string|null;status:BookingStatus;client_id:number|null;customer_id:number|null;created_at:string;handled_at:string|null;short_notice:boolean;appointment_at:string|null;reminder_sent_at:string|null;deposit_pennies:number|null;deposit_status:'due'|'paid'|null;deposit_token:string|null;deposit_checkout_id:string|null;deposit_paid_at:string|null;hold_until?:string|null;source?:string|null};
function bookingsReady(){ return once('booking_requests',async()=>{
  await clientsReady(); // client_id references clients(id), which itself needs customers
  await pool().query(`CREATE TABLE IF NOT EXISTS booking_requests (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT NOT NULL,
    treatment TEXT NOT NULL,
    location TEXT NOT NULL,
    preferences TEXT NOT NULL,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'new',
    client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
    customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    handled_at TIMESTAMPTZ)`);
  await pool().query('CREATE INDEX IF NOT EXISTS booking_requests_status_idx ON booking_requests (status, created_at DESC)');
  // Added Nov 2026, safe to run again: short-notice list, confirmed time, reminder sent.
  await pool().query(`ALTER TABLE booking_requests
    ADD COLUMN IF NOT EXISTS short_notice BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS appointment_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ`);
  // Added Dec 2026: card deposits through SumUp.
  await pool().query(`ALTER TABLE booking_requests
    ADD COLUMN IF NOT EXISTS deposit_pennies INTEGER,
    ADD COLUMN IF NOT EXISTS deposit_status TEXT,
    ADD COLUMN IF NOT EXISTS deposit_token TEXT,
    ADD COLUMN IF NOT EXISTS deposit_checkout_id TEXT,
    ADD COLUMN IF NOT EXISTS deposit_paid_at TIMESTAMPTZ`);
  await pool().query('CREATE UNIQUE INDEX IF NOT EXISTS booking_requests_deposit_token_idx ON booking_requests (deposit_token) WHERE deposit_token IS NOT NULL');
  // Added Dec 2026: customers book a free time themselves ('online'); the slot is held while they pay.
  await pool().query(`ALTER TABLE booking_requests
    ADD COLUMN IF NOT EXISTS hold_until TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS source TEXT`);
  await pool().query('CREATE INDEX IF NOT EXISTS booking_requests_appointment_idx ON booking_requests (appointment_at) WHERE appointment_at IS NOT NULL');
  await pool().query(`CREATE TABLE IF NOT EXISTS diary_blocks (
    id SERIAL PRIMARY KEY,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (ends_at > starts_at))`);
  await pool().query('CREATE INDEX IF NOT EXISTS diary_blocks_range_idx ON diary_blocks (starts_at, ends_at)');
})}
export type NewBookingRequest={name:string;email:string|null;phone:string;treatment:string;location:string;preferences:string;notes:string|null;customerId:number|null;shortNotice?:boolean};
export async function createBookingRequest(r:NewBookingRequest):Promise<BookingRequest>{
  await bookingsReady();
  // Attach it to Emma's existing client record where the phone or email matches.
  const {rows:match}=await pool().query(
    `SELECT id FROM clients
       WHERE ($1 <> '' AND phone = $1)
          OR ($2 <> '' AND lower(email) = lower($2))
       LIMIT 1`,
    [r.phone??'', r.email??'']);
  const clientId=match[0]?.id??null;
  const {rows}=await pool().query(
    `INSERT INTO booking_requests (name,email,phone,treatment,location,preferences,notes,client_id,customer_id,short_notice)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [r.name,r.email,r.phone,r.treatment,r.location,r.preferences,r.notes,clientId,r.customerId,r.shortNotice===true]);
  return rows[0] as BookingRequest;
}
// A signed-in customer's own recent requests, for their account page. Only the
// fields they need to see; never anyone else's.
export type CustomerRequest={id:number;treatment:string;location:string;status:BookingStatus;created_at:string;appointment_at:string|null;deposit_status:'due'|'paid'|null;deposit_pennies:number|null;deposit_token:string|null};
export async function listRequestsForCustomer(customerId:number,limit=5):Promise<CustomerRequest[]>{
  await bookingsReady();
  const {rows}=await pool().query('SELECT id,treatment,location,status,created_at,appointment_at,deposit_status,deposit_pennies,deposit_token FROM booking_requests WHERE customer_id=$1 ORDER BY created_at DESC LIMIT $2',[customerId,limit]);
  return rows as CustomerRequest[];
}
export type BookingRow=BookingRequest&{client_name:string|null};
export async function listBookingRequests(status?:string):Promise<BookingRow[]>{
  await bookingsReady();
  // Online bookings nobody paid for (hold ran out) are not requests: leave them out.
  const where=status&&status!=='all'?'WHERE b.status=$1':"WHERE NOT (b.status='held' AND b.hold_until<NOW())";
  const {rows}=await pool().query(
    `SELECT b.*, c.full_name AS client_name FROM booking_requests b
     LEFT JOIN clients c ON c.id=b.client_id ${where}
     ORDER BY (b.status='new') DESC, b.created_at DESC LIMIT 200`, status&&status!=='all'?[status]:[]);
  return rows as BookingRow[];
}
export async function setBookingStatus(id:number,status:BookingStatus){
  await bookingsReady();
  await pool().query("UPDATE booking_requests SET status=$2, handled_at=CASE WHEN $2='new' THEN NULL ELSE NOW() END WHERE id=$1",[id,status]);
}
// Confirm a request with a time. A new time clears any reminder already sent.
export async function setAppointment(id:number,at:string|null):Promise<BookingRequest|null>{
  await bookingsReady();
  const {rows}=await pool().query("UPDATE booking_requests SET appointment_at=$2, reminder_sent_at=NULL, status='confirmed', handled_at=NOW() WHERE id=$1 RETURNING *",[id,at]);
  return rows[0]??null;
}
// Card deposits. A booking gets a private pay link when Emma books it in; paying
// is only recorded after SumUp confirms it (see lib/payments/sumup.ts).
export async function requireDeposit(id:number,pennies:number):Promise<BookingRequest|null>{
  await bookingsReady();
  const token=randomBytes(18).toString('base64url');
  const {rows}=await pool().query(`UPDATE booking_requests SET deposit_pennies=$2,
      deposit_token=COALESCE(deposit_token,$3),deposit_status=CASE WHEN deposit_status='paid' THEN 'paid' ELSE 'due' END
    WHERE id=$1 RETURNING *`,[id,pennies,token]);
  return rows[0]??null;
}
export async function bookingByDepositToken(token:string):Promise<BookingRequest|null>{
  await bookingsReady();
  if(!/^[A-Za-z0-9_-]{16,64}$/.test(token))return null;
  const {rows}=await pool().query('SELECT * FROM booking_requests WHERE deposit_token=$1',[token]);
  return rows[0]??null;
}
export async function bookingByCheckoutId(id:string):Promise<BookingRequest|null>{
  await bookingsReady();
  const {rows}=await pool().query('SELECT * FROM booking_requests WHERE deposit_checkout_id=$1',[id]);
  return rows[0]??null;
}
export async function setDepositCheckout(id:number,checkoutId:string){await bookingsReady();await pool().query("UPDATE booking_requests SET deposit_checkout_id=$2 WHERE id=$1 AND deposit_status='due'",[id,checkoutId])}
// Returns the booking only the first time it is marked paid, so emails go once.
export async function markDepositPaid(id:number,checkoutId:string):Promise<BookingRequest|null>{
  await bookingsReady();
  // A paid deposit settles it: a booking left as "Replied, waiting" or "Needs a reply" becomes confirmed.
  const {rows}=await pool().query("UPDATE booking_requests SET deposit_status='paid',deposit_paid_at=NOW(),deposit_checkout_id=$2,status=CASE WHEN status IN ('new','offered') AND appointment_at IS NOT NULL THEN 'confirmed' ELSE status END WHERE id=$1 AND deposit_status='due' RETURNING *",[id,checkoutId]);
  return rows[0]??null;
}
export async function getBookingRequest(id:number):Promise<BookingRequest|null>{
  await bookingsReady();
  const {rows}=await pool().query('SELECT * FROM booking_requests WHERE id=$1',[id]);
  return rows[0]??null;
}
// Claim the reminders that are due (appointment within the next 24 hours, not yet
// reminded). Claiming sets reminder_sent_at first, so a reminder is never sent twice.
export async function claimDueReminders(now=new Date()):Promise<BookingRequest[]>{
  await bookingsReady();
  const {rows}=await pool().query(`UPDATE booking_requests SET reminder_sent_at=NOW()
    WHERE status='confirmed' AND email IS NOT NULL AND reminder_sent_at IS NULL
      AND appointment_at > $1 AND appointment_at <= $1::timestamptz + interval '24 hours'
    RETURNING *`,[now.toISOString()]);
  return rows;
}
// A reminder that could not be sent is released, so the next run tries again.
export async function releaseReminder(id:number){await bookingsReady();await pool().query('UPDATE booking_requests SET reminder_sent_at=NULL WHERE id=$1',[id])}
export async function upcomingAppointments(days=7):Promise<BookingRequest[]>{
  await bookingsReady();
  const {rows}=await pool().query(`SELECT * FROM booking_requests WHERE status='confirmed' AND appointment_at >= NOW() - interval '2 hours'
    AND appointment_at < NOW() + ($1 || ' days')::interval ORDER BY appointment_at`,[String(days)]);
  return rows;
}
export async function shortNoticeList():Promise<BookingRequest[]>{
  await bookingsReady();
  const {rows}=await pool().query("SELECT * FROM booking_requests WHERE short_notice AND status IN ('new','offered') ORDER BY created_at DESC LIMIT 20");
  return rows;
}
// --- Online diary (see lib/diary.ts for the slot maths) ---
const DIARY_LOCK=74531; // one booking at a time, so two people can never take the same slot
// Everything that takes up Emma's time between two instants: confirmed bookings,
// unexpired holds (someone paying right now) and blocked-out time.
async function busyBetween(q:Pick<PoolClient,'query'>,from:number,to:number,exceptId?:number):Promise<Busy[]>{
  const f=new Date(from-24*3600000).toISOString(), t=new Date(to+24*3600000).toISOString();
  const {rows:b}=await q.query(`SELECT id,treatment,appointment_at FROM booking_requests
    WHERE appointment_at IS NOT NULL AND appointment_at BETWEEN $1 AND $2 AND id<>$3
      AND (status='confirmed' OR (status='held' AND hold_until>NOW()))`,[f,t,exceptId??0]);
  const {rows:k}=await q.query('SELECT starts_at,ends_at FROM diary_blocks WHERE ends_at>$1 AND starts_at<$2',[f,t]);
  return [
    ...b.map(r=>{const s=new Date(r.appointment_at).getTime();return {start:s,end:s+durationFromTreatment(r.treatment)*60000}}),
    ...k.map(r=>({start:new Date(r.starts_at).getTime(),end:new Date(r.ends_at).getTime()})),
  ];
}
export async function diaryBusy(from:number,to:number):Promise<Busy[]>{await bookingsReady();return busyBetween(pool(),from,to)}
async function locked<T>(fn:(q:PoolClient)=>Promise<T>):Promise<T>{
  const q=await pool().connect();
  try{await q.query('BEGIN');await q.query('SELECT pg_advisory_xact_lock($1)',[DIARY_LOCK]);const out=await fn(q);await q.query('COMMIT');return out}
  catch(e){await q.query('ROLLBACK').catch(()=>{});throw e}
  finally{q.release()}
}
export type NewOnlineBooking={name:string;email:string;phone:string;treatment:string;location:string;at:string;notes:string|null;customerId:number|null;depositPennies:number|null;holdMins:number};
// Book a slot the customer picked. `stillFree` re-checks the slot against the diary
// inside the lock. With a card deposit the slot is held until they pay; otherwise
// it is confirmed straight away. Returns null if someone else got there first.
export async function createOnlineBooking(r:NewOnlineBooking,stillFree:(busy:Busy[])=>boolean):Promise<BookingRequest|null>{
  await bookingsReady();
  const at=Date.parse(r.at);
  return locked(async q=>{
    if(!stillFree(await busyBetween(q,at,at)))return null;
    const {rows:match}=await q.query(`SELECT id FROM clients WHERE ($1<>'' AND phone=$1) OR ($2<>'' AND lower(email)=lower($2)) LIMIT 1`,[r.phone,r.email]);
    const held=!!r.depositPennies;
    const {rows}=await q.query(`INSERT INTO booking_requests
      (name,email,phone,treatment,location,preferences,notes,client_id,customer_id,status,appointment_at,handled_at,source,hold_until,deposit_pennies,deposit_status,deposit_token)
      VALUES ($1,$2,$3,$4,$5,'Booked online',$6,$7,$8,$9,$10,NOW(),'online',$11,$12,$13,$14) RETURNING *`,
      [r.name,r.email,r.phone,r.treatment,r.location,r.notes,match[0]?.id??null,r.customerId,held?'held':'confirmed',new Date(at).toISOString(),
       held?new Date(Date.now()+r.holdMins*60000).toISOString():null,r.depositPennies,held?'due':null,held?randomBytes(18).toString('base64url'):null]);
    return rows[0] as BookingRequest;
  });
}
// The deposit for a held slot has been paid: confirm it, unless the slot was given
// away after the hold ran out. Then it goes back to Needs a reply for Emma to sort.
export async function confirmHeldBooking(id:number,stillFree:(busy:Busy[])=>boolean):Promise<{state:'confirmed'|'clash';booking:BookingRequest}|null>{
  await bookingsReady();
  return locked(async q=>{
    const {rows:[b]}=await q.query("SELECT * FROM booking_requests WHERE id=$1 AND status='held' FOR UPDATE",[id]);
    if(!b||!b.appointment_at)return null;
    const at=new Date(b.appointment_at).getTime();
    const free=new Date(b.hold_until).getTime()>Date.now()||stillFree(await busyBetween(q,at,at,id));
    const {rows}=free
      ?await q.query("UPDATE booking_requests SET status='confirmed',hold_until=NULL,handled_at=NOW() WHERE id=$1 RETURNING *",[id])
      :await q.query("UPDATE booking_requests SET status='new',hold_until=NULL,handled_at=NULL,preferences='Booked online and paid the deposit, but the time was taken while they were paying. Please offer another time.' WHERE id=$1 RETURNING *",[id]);
    return {state:free?'confirmed':'clash',booking:rows[0] as BookingRequest};
  });
}
export type DiaryEntry={kind:'booking';id:number;at:string;name:string;phone:string;email:string|null;treatment:string;location:string;status:BookingStatus;deposit_status:string|null;deposit_pennies:number|null;hold_until:string|null;source:string|null}
  |{kind:'block';id:number;at:string;ends_at:string;note:string|null};
export async function listDiary(from:number,to:number):Promise<DiaryEntry[]>{
  await bookingsReady();
  const f=new Date(from).toISOString(), t=new Date(to).toISOString();
  const {rows:b}=await pool().query(`SELECT id,appointment_at,name,phone,email,treatment,location,status,deposit_status,deposit_pennies,hold_until,source FROM booking_requests
    WHERE appointment_at>=$1 AND appointment_at<$2 AND (status='confirmed' OR (status='held' AND hold_until>NOW())) ORDER BY appointment_at`,[f,t]);
  const {rows:k}=await pool().query('SELECT id,starts_at,ends_at,note FROM diary_blocks WHERE ends_at>$1 AND starts_at<$2 ORDER BY starts_at',[f,t]);
  return [
    ...b.map(r=>({kind:'booking' as const,id:r.id,at:new Date(r.appointment_at).toISOString(),name:r.name,phone:r.phone,email:r.email,treatment:r.treatment,location:r.location,status:r.status,deposit_status:r.deposit_status,deposit_pennies:r.deposit_pennies,hold_until:r.hold_until,source:r.source})),
    ...k.map(r=>({kind:'block' as const,id:r.id,at:new Date(r.starts_at).toISOString(),ends_at:new Date(r.ends_at).toISOString(),note:r.note})),
  ].sort((x,y)=>x.at.localeCompare(y.at));
}
export async function addDiaryBlock(start:string,end:string,note:string|null){
  await bookingsReady();
  const {rows}=await pool().query('INSERT INTO diary_blocks (starts_at,ends_at,note) VALUES ($1,$2,$3) RETURNING id',[start,end,note]);
  return rows[0].id as number;
}
export async function deleteDiaryBlock(id:number){await bookingsReady();await pool().query('DELETE FROM diary_blocks WHERE id=$1',[id])}

export async function countNewBookingRequests():Promise<number>{
  await bookingsReady();
  const {rows}=await pool().query("SELECT count(*)::int AS n FROM booking_requests WHERE status='new'");
  return rows[0]?.n??0;
}

// ---------------------------------------------------------------------------
// Private settings. Kept out of site_content on purpose: GET /api/content is
// public, and things like the address booking alerts go to must not be.
function settingsReady(){return once('app_settings',async()=>{await pool().query('CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())')})}
export async function getSetting(key:string):Promise<string|null>{
  if(!process.env.DATABASE_URL)return null;
  await settingsReady();
  const {rows}=await pool().query('SELECT value FROM app_settings WHERE key=$1',[key]);
  return rows[0]?.value??null;
}
export async function setSetting(key:string,value:string|null){
  await settingsReady();
  if(value===null||value===''){await pool().query('DELETE FROM app_settings WHERE key=$1',[key]);return}
  await pool().query('INSERT INTO app_settings(key,value,updated_at) VALUES($1,$2,NOW()) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=NOW()',[key,value]);
}

// --- Money: takings and costs. Admin only; never part of the public content. ---
export type {MoneyEntry} from './money';
function moneyReady(){return once('money_entries',async()=>{await pool().query(`CREATE TABLE IF NOT EXISTS money_entries (
  id SERIAL PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('in','out')),
  source TEXT NOT NULL DEFAULT 'manual',
  amount_pennies INTEGER NOT NULL CHECK (amount_pennies >= 0),
  fee_pennies INTEGER NOT NULL DEFAULT 0,
  occurred_on DATE NOT NULL,
  category TEXT NOT NULL DEFAULT 'Other',
  description TEXT,
  external_id TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  await pool().query('CREATE INDEX IF NOT EXISTS money_entries_date_idx ON money_entries (occurred_on DESC)');
})}
export async function listMoneyEntries(sinceIso:string):Promise<import('./money').MoneyEntry[]>{
  await moneyReady();
  const {rows}=await pool().query("SELECT id,kind,source,amount_pennies,fee_pennies,to_char(occurred_on,'YYYY-MM-DD') AS occurred_on,category,description FROM money_entries WHERE occurred_on >= $1 ORDER BY occurred_on DESC, id DESC",[sinceIso]);
  return rows;
}
export async function addMoneyEntry(e:{kind:'in'|'out';source:string;amount_pennies:number;fee_pennies?:number;occurred_on:string;category:string;description:string|null;external_id?:string|null}):Promise<boolean>{
  await moneyReady();
  const r=await pool().query('INSERT INTO money_entries(kind,source,amount_pennies,fee_pennies,occurred_on,category,description,external_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (external_id) DO NOTHING',
    [e.kind,e.source,e.amount_pennies,e.fee_pennies??0,e.occurred_on,e.category,e.description,e.external_id??null]);
  return (r.rowCount??0)>0;
}
export async function deleteMoneyEntry(id:number){
  await moneyReady();
  // Synced card payments come back on the next sync, so only hand-entered ones can be deleted.
  const r=await pool().query("DELETE FROM money_entries WHERE id=$1 AND external_id IS NULL",[id]);
  return (r.rowCount??0)>0;
}

// --- Gift vouchers: sold with the salon's own payment links, issued once paid. ---
export type Voucher={id:number;code:string|null;amount_pennies:number;balance_pennies:number;buyer_name:string;buyer_email:string|null;recipient_name:string|null;message:string|null;status:'pending'|'issued'|'void';created_at:string;issued_at:string|null;expires_on:string|null};
function vouchersReady(){return once('vouchers',async()=>{
  await pool().query(`CREATE TABLE IF NOT EXISTS vouchers (
    id SERIAL PRIMARY KEY, code TEXT UNIQUE, amount_pennies INTEGER NOT NULL CHECK (amount_pennies > 0),
    balance_pennies INTEGER NOT NULL CHECK (balance_pennies >= 0), buyer_name TEXT NOT NULL, buyer_email TEXT,
    recipient_name TEXT, message TEXT, status TEXT NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), issued_at TIMESTAMPTZ, expires_on DATE)`);
  await pool().query(`CREATE TABLE IF NOT EXISTS voucher_uses (id SERIAL PRIMARY KEY, voucher_id INTEGER NOT NULL REFERENCES vouchers(id) ON DELETE CASCADE,
    amount_pennies INTEGER NOT NULL CHECK (amount_pennies > 0), note TEXT, used_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
})}
const VOUCHER_COLS="id,code,amount_pennies,balance_pennies,buyer_name,buyer_email,recipient_name,message,status,created_at,issued_at,to_char(expires_on,'YYYY-MM-DD') AS expires_on";
export async function createVoucherOrder(v:{amount_pennies:number;buyer_name:string;buyer_email:string|null;recipient_name:string|null;message:string|null}):Promise<Voucher>{
  await vouchersReady();
  const {rows}=await pool().query(`INSERT INTO vouchers(amount_pennies,balance_pennies,buyer_name,buyer_email,recipient_name,message) VALUES($1,$1,$2,$3,$4,$5) RETURNING ${VOUCHER_COLS}`,
    [v.amount_pennies,v.buyer_name,v.buyer_email,v.recipient_name,v.message]);
  return rows[0];
}
export async function listVouchers():Promise<Voucher[]>{
  await vouchersReady();
  const {rows}=await pool().query(`SELECT ${VOUCHER_COLS} FROM vouchers ORDER BY (status='pending') DESC, created_at DESC LIMIT 300`);
  return rows;
}
// Issue a paid voucher: give it a code and an expiry. Only a pending voucher can be issued.
export async function issueVoucher(id:number,code:string,expiresOn:string|null):Promise<Voucher|null>{
  await vouchersReady();
  const {rows}=await pool().query(`UPDATE vouchers SET status='issued',code=$2,issued_at=NOW(),expires_on=$3 WHERE id=$1 AND status='pending' RETURNING ${VOUCHER_COLS}`,[id,code,expiresOn]);
  return rows[0]??null;
}
export async function voidVoucher(id:number){await vouchersReady();await pool().query("UPDATE vouchers SET status='void' WHERE id=$1",[id])}
export async function findVoucher(code:string):Promise<Voucher|null>{
  await vouchersReady();
  const {rows}=await pool().query(`SELECT ${VOUCHER_COLS} FROM vouchers WHERE upper(code)=upper($1)`,[code.trim()]);
  return rows[0]??null;
}
// Take an amount off a voucher. Never below zero, never on an expired or unissued one.
export async function redeemVoucher(code:string,amount:number,note:string|null):Promise<{ok:true;voucher:Voucher}|{ok:false;error:string}>{
  await vouchersReady();
  const db=await pool().connect();
  try{
    await db.query('BEGIN');
    const {rows}=await db.query(`SELECT ${VOUCHER_COLS} FROM vouchers WHERE upper(code)=upper($1) FOR UPDATE`,[code.trim()]);
    const v=rows[0] as Voucher|undefined;
    if(!v){await db.query('ROLLBACK');return {ok:false,error:'No voucher with that code'}}
    if(v.status!=='issued'){await db.query('ROLLBACK');return {ok:false,error:v.status==='void'?'That voucher was cancelled':'That voucher has not been issued yet'}}
    if(v.expires_on&&v.expires_on<new Date().toISOString().slice(0,10)){await db.query('ROLLBACK');return {ok:false,error:`That voucher expired on ${v.expires_on}`}}
    if(amount>v.balance_pennies){await db.query('ROLLBACK');return {ok:false,error:'That is more than is left on the voucher'}}
    await db.query('INSERT INTO voucher_uses(voucher_id,amount_pennies,note) VALUES($1,$2,$3)',[v.id,amount,note]);
    const u=await db.query(`UPDATE vouchers SET balance_pennies=balance_pennies-$2 WHERE id=$1 RETURNING ${VOUCHER_COLS}`,[v.id,amount]);
    await db.query('COMMIT');
    return {ok:true,voucher:u.rows[0]};
  }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}
  finally{db.release()}
}

// --- Courses: a set number of sessions sold together, ticked off visit by visit. ---
export type Course={id:number;customer_id:number|null;person_name:string;title:string;sessions_total:number;sessions_used:number;note:string|null;created_at:string;expires_on:string|null};
function coursesReady(){return once('courses',async()=>{
  await customersReady();
  await pool().query(`CREATE TABLE IF NOT EXISTS courses (
    id SERIAL PRIMARY KEY, customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL, person_name TEXT NOT NULL,
    title TEXT NOT NULL, sessions_total INTEGER NOT NULL CHECK (sessions_total BETWEEN 1 AND 100),
    sessions_used INTEGER NOT NULL DEFAULT 0 CHECK (sessions_used >= 0), note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), expires_on DATE)`);
  await pool().query(`CREATE TABLE IF NOT EXISTS course_uses (id SERIAL PRIMARY KEY, course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE, used_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
})}
const COURSE_COLS="id,customer_id,person_name,title,sessions_total,sessions_used,note,created_at,to_char(expires_on,'YYYY-MM-DD') AS expires_on";
export async function createCourse(c:{customer_id:number|null;person_name:string;title:string;sessions_total:number;note:string|null;expires_on:string|null}):Promise<Course>{
  await coursesReady();
  const {rows}=await pool().query(`INSERT INTO courses(customer_id,person_name,title,sessions_total,note,expires_on) VALUES($1,$2,$3,$4,$5,$6) RETURNING ${COURSE_COLS}`,
    [c.customer_id,c.person_name,c.title,c.sessions_total,c.note,c.expires_on]);
  return rows[0];
}
export async function listCourses():Promise<Course[]>{
  await coursesReady();
  const {rows}=await pool().query(`SELECT ${COURSE_COLS} FROM courses ORDER BY (sessions_used<sessions_total) DESC, created_at DESC LIMIT 300`);
  return rows;
}
export async function coursesForCustomer(customerId:number):Promise<Course[]>{
  await coursesReady();
  const {rows}=await pool().query(`SELECT ${COURSE_COLS} FROM courses WHERE customer_id=$1 ORDER BY created_at DESC`,[customerId]);
  return rows;
}
// Use one session (or put one back). Stays between 0 and the course size.
export async function markCourseSession(id:number,undo=false):Promise<Course|null>{
  await coursesReady();
  const {rows}=await pool().query(undo
    ?`UPDATE courses SET sessions_used=sessions_used-1 WHERE id=$1 AND sessions_used>0 RETURNING ${COURSE_COLS}`
    :`UPDATE courses SET sessions_used=sessions_used+1 WHERE id=$1 AND sessions_used<sessions_total RETURNING ${COURSE_COLS}`,[id]);
  if(rows[0]&&!undo)await pool().query('INSERT INTO course_uses(course_id) VALUES($1)',[id]);
  return rows[0]??null;
}
export async function deleteCourse(id:number){await coursesReady();await pool().query('DELETE FROM courses WHERE id=$1',[id])}
