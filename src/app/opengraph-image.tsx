import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'NexZen Studio digital guides and learning resources';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Branded default OpenGraph image. */
export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          padding: '0 96px',
          background: 'linear-gradient(135deg, #080617 0%, #14103a 100%)',
          color: 'white',
        }}
      >
        <div style={{ display: 'flex', fontSize: 34, fontWeight: 600, color: '#c4b5fd' }}>NexZen Studio</div>
        <div style={{ display: 'flex', marginTop: 24, fontSize: 70, fontWeight: 800, lineHeight: 1.08, maxWidth: 940 }}>
          Digital guides and downloadable learning resources
        </div>
        <div style={{ display: 'flex', marginTop: 28, fontSize: 30, color: '#cbd5e1' }}>
          Secure Razorpay checkout · Instant digital delivery
        </div>
      </div>
    ),
    { ...size }
  );
}
