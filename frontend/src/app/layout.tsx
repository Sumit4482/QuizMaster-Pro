import type { Metadata, Viewport } from 'next';
import { Inter, Bricolage_Grotesque, JetBrains_Mono } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { SocketProvider } from '@/contexts/SocketContext';
import { ErrorBoundary } from '@/components/providers/ErrorBoundary';
import { PerformanceProvider } from '@/components/providers/PerformanceProvider';
import '@/styles/globals.css';

const body = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-body' });
const display = Bricolage_Grotesque({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-display',
  axes: ['wdth', 'opsz'],
});
const mono = JetBrains_Mono({ subsets: ['latin'], display: 'swap', variable: '--font-mono' });

// Configure viewport separately in Next.js 14+
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: '#0b0b0a',
};

// Set metadata base for proper Open Graph images
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'QuizMaster Pro',
    template: '%s | QuizMaster Pro'
  },
  description: 'Industry-Level Multiplayer Quiz Platform - Real-time quizzes with AI-powered question generation, advanced analytics, and seamless collaboration',
  keywords: [
    'quiz platform', 
    'multiplayer quiz', 
    'real-time gaming', 
    'education technology', 
    'AI-powered questions', 
    'collaborative learning',
    'quiz maker',
    'online assessment',
    'gamified learning',
    'educational games'
  ],
  authors: [{ name: 'QuizMaster Pro Team', url: siteUrl }],
  creator: 'QuizMaster Pro Team',
  publisher: 'QuizMaster Pro',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },

  openGraph: {
    title: 'QuizMaster Pro - Industry-Level Multiplayer Quiz Platform',
    description: 'Create, play, and master quizzes with our advanced real-time multiplayer platform featuring AI-powered questions and comprehensive analytics',
    type: 'website',
    locale: 'en_US',
    url: siteUrl,
    siteName: 'QuizMaster Pro',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'QuizMaster Pro - Multiplayer Quiz Platform',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'QuizMaster Pro - Industry-Level Quiz Platform',
    description: 'Create, play, and master quizzes with real-time multiplayer features',
    creator: '@quizmasterpro',
    images: ['/twitter-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      noimageindex: false,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    // Add verification codes when available
    ...(process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION && {
      google: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION,
    }),
  },
  alternates: {
    canonical: siteUrl,
  },
  category: 'education',
};

interface RootLayoutProps {
  children: React.ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" className="dark">
      <head>
        {/* PWA */}
        <link rel="manifest" href="/manifest.json" />
        
      </head>
      <body className={`${body.variable} ${display.variable} ${mono.variable} grain font-sans min-h-screen bg-ink-950 text-ink-50 antialiased`} suppressHydrationWarning>
        <ErrorBoundary level="page">
          <PerformanceProvider enableReporting={process.env.NODE_ENV === 'production'}>
            <ThemeProvider>
              <AuthProvider>
                <SocketProvider>
                  {/* Skip to main content link for accessibility */}
                  <a
                    href="#main-content"
                    className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-volt-400 focus:px-4 focus:py-2 focus:text-ink-950 focus:outline-none"
                  >
                    Skip to main content
                  </a>

                  {/* Main application content */}
                  <div id="main-content" className="min-h-screen">
                    <ErrorBoundary level="section">
                      {children}
                    </ErrorBoundary>
                  </div>

                  {/* Global toast notifications */}
                  <Toaster
                    position="top-center"
                    gutter={10}
                    toastOptions={{
                      duration: 3500,
                      style: {
                        background: '#1d1c1a',
                        color: '#f6f5f0',
                        fontSize: '14px',
                        fontWeight: 500,
                        maxWidth: '480px',
                        borderRadius: '14px',
                        padding: '12px 16px',
                        boxShadow: '0 24px 60px -20px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.08)',
                      },
                      success: { iconTheme: { primary: '#d6ff3a', secondary: '#0b0b0a' } },
                      error: { iconTheme: { primary: '#ff5a5f', secondary: '#0b0b0a' }, duration: 5000 },
                      loading: { iconTheme: { primary: '#d6ff3a', secondary: '#1d1c1a' } },
                    }}
                  />
                </SocketProvider>
              </AuthProvider>
            </ThemeProvider>
          </PerformanceProvider>
        </ErrorBoundary>

        
      </body>
    </html>
  );
}
