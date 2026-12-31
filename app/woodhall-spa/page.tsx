import TownPage,{townMetadata} from '../town-page';

export const dynamic='force-dynamic';
export const generateMetadata=()=>townMetadata('woodhall');
export default function Page(){return <TownPage town="woodhall"/>;}
