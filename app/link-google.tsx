export function LinkGoogle({role,linked}:{role:'customer'|'restaurant';linked:boolean}){
  if(linked)return <p className="muted">Google is linked to this account.</p>;
  return <form action="/api/auth/google/start" method="post">
    <input type="hidden" name="role" value={role}/>
    <input type="hidden" name="link" value="1"/>
    <button type="submit" className="button secondary">Link Google account</button>
  </form>;
}
