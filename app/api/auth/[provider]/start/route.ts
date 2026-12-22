import {beginSocial,origin,providerSchema,roleSchema} from '@/lib/social-auth';
import {Problem} from '@/lib/rules';

export async function POST(request:Request,{params}:{params:Promise<{provider:string}>}){
  const json=request.headers.get('accept')==='application/json';
  try{
    if(request.headers.get('origin')!==origin())return new Response(null,{status:403});
    const provider=providerSchema.parse((await params).provider);
    const form=await request.formData();
    const role=roleSchema.parse(form.get('role'));
    const url=await beginSocial(provider,role,String(form.get('next')??''),form.get('link')==='1');
    return json?Response.json({url},{headers:{'Cache-Control':'no-store'}}):Response.redirect(url,303);
  }catch(error){
    return json?Response.json({error:error instanceof Problem?error.message:'Sign-in could not be started.'},{status:error instanceof Problem?error.status:400}):
      Response.redirect(origin()+'/login?social=google',303);
  }
}
