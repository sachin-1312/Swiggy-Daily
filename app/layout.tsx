import type {Metadata} from 'next';
import '@fontsource-variable/dm-sans';
import '@fontsource/dm-serif-text/400.css';
import './style.css';
import './journey.css';
export const metadata:Metadata={title:{default:'Daily · Your week, well fed',template:'%s · Daily'},description:'Plan everyday meals for campus and work.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" data-scroll-behavior="smooth"><body>{children}</body></html>;}

