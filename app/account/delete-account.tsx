'use client';
import {FormEvent,useState} from 'react';

// "Delete my account": the customer types their password again to confirm.
export default function DeleteAccount({privacyLive}:{privacyLive:boolean}){
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function go(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError('');
    const r=await fetch('/api/account/delete',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password:new FormData(e.currentTarget).get('password')})});
    const d=await r.json().catch(()=>({}));
    if(r.ok){window.location.assign('/account-deleted');return}
    setError(d.error||'Something went wrong. Please try again.');setBusy(false);
  }
  return <section className="delete-account">
    <p className="label">Your account</p>
    {!open?<button type="button" className="text-link" onClick={()=>setOpen(true)}>Delete my account</button>:
    <form onSubmit={go}>
      <p>This removes your login, your details and your Soul Points straight away. It cannot be undone. Past appointments stay in our records without your name or contact details.{privacyLive&&<> More in our <a href="/privacy">privacy policy</a>.</>}</p>
      <label>Type your password to confirm<input name="password" type="password" required autoComplete="current-password"/></label>
      {error&&<p className="login-error">{error}</p>}
      <div className="delete-actions"><button className="danger" disabled={busy}>{busy?'Deleting…':'Delete my account for good'}</button><button type="button" className="text-link" onClick={()=>{setOpen(false);setError('')}}>Keep my account</button></div>
    </form>}
  </section>;
}
