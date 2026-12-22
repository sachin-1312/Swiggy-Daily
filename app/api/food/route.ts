import {authorize} from '@/lib/auth';
import {checkOrigin} from '@/app/actions';
import {errorResponse,readFood} from '@/lib/mcp';
export async function POST(request:Request){
  try{
    await checkOrigin();
    const user=await authorize('customer');
    return Response.json(await readFood(user.id,await request.json()),{headers:{'Cache-Control':'no-store'}});
  }catch(error){return errorResponse(error);}
}

