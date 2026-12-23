import type { Metadata } from 'next';
import { Suspense } from 'react';
import '@fontsource-variable/vazirmatn';
import AppRuntime from '@/components/AppRuntime';
import 'katex/dist/katex.min.css';
import './globals.css';
import AppShell from '@/components/AppShell';

export const metadata: Metadata = {
  title: 'اپسیلون | فهم عمیق، تسلط واقعی',
  description: 'پیشخوان یادگیری، نقشه دانش و آزمایشگاه‌های تعاملی برای دانش‌آموزان ریاضی و تجربی',
};

/** Runs before first paint so theme + skin are applied with zero flash. */
const bootScript = [
  "(function(){",
  "  var root=document.documentElement;",
  "  try{",
  "    var t=localStorage.getItem('epsilon-theme');",
  "    root.dataset.theme=t==='dark'?'dark':'light';",
  "    var s=localStorage.getItem('epsilon_skin');",
  "    root.dataset.skin=(s==='editorial'||s==='tactile'||s==='hybrid')?s:'hybrid';",
  "  }catch(e){",
  "    root.dataset.theme='light';root.dataset.skin='hybrid';",
  "  }",
  "})();",
].join('');

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{__html: bootScript}} />
      </head>
      <body>
        <Suspense fallback={<div className="loading" />}>
          <AppShell>{children}</AppShell>
        </Suspense>
        <AppRuntime />
      </body>
    </html>
  );
}

