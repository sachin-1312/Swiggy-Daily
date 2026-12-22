import Image from 'next/image';
import Link from 'next/link';
import {ArrowLeft, ShieldCheck, UtensilsCrossed} from 'lucide-react';
import {Action} from './components';

export function AdminLogin(){
  return <main className="login-page admin-login-page">
    <section className="login-card" aria-labelledby="admin-sign-in-heading">
      <div className="login-visual">
        <Image className="admin-login-photo" src="/admin-sign-in.webp" alt="" fill sizes="(max-width: 720px) 100vw, 530px" preload/>
        <Link className="login-brand" href="/" aria-label="Daily home"><UtensilsCrossed size={23}/> daily.</Link>
        <div className="login-photo-caption"><span>DAILY OPERATIONS</span><p>Campus operations</p></div>
      </div>
      <section className="login-panel">
        <Link className="login-back text-link" href="/login"><ArrowLeft size={16}/> Back to sign in</Link>
        <span className="icon-block admin-login-icon"><ShieldCheck size={22} aria-hidden="true"/></span>
        <h1 id="admin-sign-in-heading">Administrator sign in</h1>
        <p>Use your Daily administrator credentials.</p>
        <Action op="admin.login" label="Sign in">
          <label>Administrator ID<input name="handle" autoComplete="username" required/></label>
          <label>Password<input type="password" name="password" autoComplete="current-password" required/></label>
        </Action>
      </section>
    </section>
  </main>;
}
