// A photo shown smaller than the space it sits in ("zoomed out"), with a soft,
// blurred copy of itself filling the rest. Used when a photo's shape does not
// suit the space: a tall photo in a wide banner, or a wide advert in a card.
// zoom 0 shows the whole photo; higher values zoom in. 100 (or unset) means the
// normal edge-to-edge crop, which the callers draw themselves.
export const isFramed=(zoom?:number)=>typeof zoom==='number'&&zoom<100;
export const frameScale=(zoom:number)=>1+Math.max(0,Math.min(100,zoom))/100*3;

export default function FramedPhoto({src,x=50,y=50,zoom=0,className=''}:{src:string;x?:number;y?:number;zoom?:number;className?:string}){
  return <span className={`framed ${className}`.trim()} aria-hidden="true">
    <span className="framed-fill" style={{backgroundImage:`url('${src}')`}}/>
    <img src={src} alt="" style={{objectPosition:`${x}% ${y}%`,transform:`scale(${frameScale(zoom)})`,transformOrigin:`${x}% ${y}%`}}/>
  </span>;
}
