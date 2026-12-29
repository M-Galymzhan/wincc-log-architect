import { ImageResponse } from 'next/og';
import { APP_VERSION } from '../lib/version';

export const alt = `Siemens WinCC Log & Storage Architect v${APP_VERSION}`;
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#0B1120',
          padding: '60px 72px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          borderTop: '8px solid #00646E',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '12px',
                backgroundColor: '#00646E',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg
                width="30"
                height="30"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="4" y="4" width="16" height="16" rx="2" />
                <rect x="9" y="9" width="6" height="6" />
                <path d="M15 2v2M9 2v2M15 20v2M9 20v2M2 15h2M2 9h2M20 15h2M20 9h2" />
              </svg>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '20px', fontWeight: 800, color: '#FFFFFF', letterSpacing: '0.04em' }}>
                WINCC LOG ARCHITECT
              </span>
              <span style={{ fontSize: '15px', color: '#22C4D6', fontWeight: 600 }}>
                TIA Portal V14-V21+ &amp; WinCC V7/V8 Sizing Workbench
              </span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: '#111827',
              border: '1px solid #00646E',
              padding: '8px 18px',
              borderRadius: '8px',
              color: '#22C4D6',
              fontSize: '16px',
              fontWeight: 700,
              fontFamily: 'monospace',
            }}
          >
            v{APP_VERSION}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div
            style={{
              fontSize: '52px',
              fontWeight: 800,
              color: '#F8FAFC',
              lineHeight: 1.12,
              letterSpacing: '-0.02em',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <span>Siemens WinCC Log &amp;</span>
            <span style={{ color: '#22C4D6' }}>Storage Architect</span>
          </div>
          <div
            style={{
              fontSize: '21px',
              color: '#94A3B8',
              lineHeight: 1.45,
              maxWidth: '940px',
            }}
          >
            Engineering sizing for SQLite WAL, MS SQL Server, Comfort RDB/CSV, industrial SD endurance,
            S7comm bandwidth, ISA-18.2 alarm load, and TIA Portal XLSX export.
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          {[
            'WinCC Unified (SQLite / MS SQL)',
            'Comfort 10k / 20k / 50k Limits',
            'WinCC Pro (Fast <=60s / Slow)',
            '30-Col TIA Portal XLSX',
          ].map((label) => (
            <div
              key={label}
              style={{
                display: 'flex',
                backgroundColor: '#111827',
                border: '1px solid #334155',
                padding: '10px 16px',
                borderRadius: '8px',
                color: '#E2E8F0',
                fontSize: '15px',
                fontWeight: 600,
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
