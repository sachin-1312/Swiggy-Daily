'use client';

export default function ErrorPage({reset}:{error:Error;reset:()=>void}){
  return <main className="main"><section className="panel stack"><h1>The workspace is temporarily unavailable</h1><p>Try again in a moment.</p><button className="button" onClick={reset}>Try again</button></section></main>;
}
