import {principal} from '@/lib/auth';
import {AdminLogin} from '../admin-login';
import {Operations} from '../operations-ui';
import {Shell} from '../ui';

export const dynamic='force-dynamic';

export default async function AdminPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const user=await principal('admin');
  if(!user)return <AdminLogin/>;
  return <Shell role="admin" current="/admin"><Operations user={user} section="overview" search={await searchParams}/></Shell>;
}
