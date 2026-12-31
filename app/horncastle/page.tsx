import TownPage,{townMetadata} from '../town-page';

export const dynamic='force-dynamic';
export const generateMetadata=()=>townMetadata('horncastle');
export default function Page(){return <TownPage town="horncastle"/>;}
