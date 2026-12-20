import type {NextConfig} from 'next';
const dev=process.env.NODE_ENV!=='production';
const csp=["default-src 'self'","object-src 'none'","base-uri 'self'","form-action 'self'",dev?'frame-ancestors *':"frame-ancestors 'none'","img-src 'self' data: blob:","font-src 'self' data:","style-src 'self' 'unsafe-inline'","script-src 'self' 'unsafe-inline'"+(dev?" 'unsafe-eval'":""),"connect-src 'self'","worker-src 'self' blob:","manifest-src 'self'"].join('; ');
const nextConfig:NextConfig={async headers(){const headers=[{key:'Content-Security-Policy',value:csp},{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},{key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=(), payment=(), usb=()'},{key:'Cross-Origin-Opener-Policy',value:'same-origin'},...(dev?[]:[{key:'X-Frame-Options',value:'DENY'}])];return[{source:'/:path*',headers}]}};
export default nextConfig;
