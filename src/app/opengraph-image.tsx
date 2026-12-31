import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'Bannrr — Open-Source Gamer Banner Studio';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 84px',
          backgroundColor: '#0A0D12',
          color: '#F5F7FA',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '14px',
              backgroundColor: '#151B24',
              border: '2px solid #D4A853',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '28px',
              fontWeight: 800,
            }}
          >
            b
          </div>
          <span style={{ fontSize: '32px', fontWeight: 800 }}>bannrr</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ fontSize: '68px', fontWeight: 800, lineHeight: 1.08 }}>
            Steam Profile Cards & Highlight Clips
          </div>
          <div style={{ fontSize: '28px', fontWeight: 600, color: '#9BA6B8' }}>
            Zero login · Browser-native PNG & 60 FPS MP4 · Open Source
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255,255,255,0.12)',
            paddingTop: '28px',
            fontSize: '24px',
            fontWeight: 700,
            color: '#D4A853',
          }}
        >
          <span>bannrr.r4yv.tech</span>
          <span style={{ color: '#8F9BAC' }}>Steam · MLBB Soon</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
