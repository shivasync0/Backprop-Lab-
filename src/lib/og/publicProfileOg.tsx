import { ImageResponse } from 'next/og'
import type { ProgressCellState } from '@/components/ui'
import type { PublicProfileData } from '@/lib/server/profile-service'

export const OG_IMAGE_WIDTH = 1200
export const OG_IMAGE_HEIGHT = 630

const CELL_HEX: Record<ProgressCellState, string> = {
  mastered: '#1FA463',
  practiced: '#2F6FED',
  read: '#FFE066',
  overdue: '#E5484D',
  empty: '#FBF7EE',
}

/**
 * Pure Satori-compatible flexbox JSX for the 1200x630 public profile Open Graph card:
 * - Warm notebook paper background (#FBF7EE), pen-ink border (#1F2A44), offset shadow
 * - Display name in monospace
 * - Stamped BACKPROP LAB wordmark in top-right corner
 * - Giant mastered count
 * - Top 3 section ProgressBlocks
 */
export function renderPublicProfileOgElement(profile: PublicProfileData) {
  const topThree = profile.topSections.slice(0, 3)

  return (
    <div
      style={{
        width: '1200px',
        height: '630px',
        display: 'flex',
        backgroundColor: '#FBF7EE',
        padding: '32px',
        color: '#1F2A44',
        fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#FBF7EE',
          border: '4px solid #1F2A44',
          borderRadius: '24px 6px 20px 6px / 6px 20px 6px 24px',
          boxShadow: '10px 10px 0 #1F2A44',
          padding: '34px 40px',
        }}
      >
        {/* Top Row: Mono Display Name + Stamped App Wordmark */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            width: '100%',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                fontFamily: 'monospace',
                fontSize: '24px',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
              }}
            >
              <span>{profile.displayName.toUpperCase()}</span>
              <span>/</span>
              <span>@{profile.slug.toUpperCase()}</span>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <div
                style={{
                  display: 'flex',
                  backgroundColor: '#FFD600',
                  border: '3px solid #000000',
                  padding: '6px 14px',
                  fontFamily: 'monospace',
                  fontSize: '18px',
                  fontWeight: 700,
                }}
              >
                {profile.streak.current} DAY STREAK
              </div>
              <div
                style={{
                  display: 'flex',
                  backgroundColor: '#00E676',
                  border: '3px solid #000000',
                  padding: '6px 14px',
                  fontFamily: 'monospace',
                  fontSize: '18px',
                  fontWeight: 700,
                }}
              >
                {profile.earnedBadges.length} BADGES
              </div>
            </div>
          </div>

          {/* Stamped corner app wordmark */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              backgroundColor: '#000000',
              color: '#F4F0E6',
              border: '4px solid #000000',
              boxShadow: '6px 6px 0 #FFD600',
              padding: '12px 20px',
              fontSize: '26px',
              fontWeight: 700,
              letterSpacing: '-0.02em',
            }}
          >
            <span
              style={{
                display: 'flex',
                backgroundColor: '#FFD600',
                color: '#000000',
                padding: '2px 10px',
              }}
            >
              ∇
            </span>
            <span>BACKPROP LAB</span>
          </div>
        </div>

        {/* Center: Giant Mastered Count */}
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            borderTop: '4px solid #000000',
            borderBottom: '4px solid #000000',
            paddingTop: '18px',
            paddingBottom: '18px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '24px' }}>
            <span
              style={{
                fontSize: '116px',
                fontWeight: 700,
                lineHeight: 0.9,
                letterSpacing: '-0.04em',
              }}
            >
              {profile.mastery.mastered} / {profile.mastery.total}
            </span>
            <span
              style={{
                fontFamily: 'monospace',
                fontSize: '26px',
                fontWeight: 700,
                textTransform: 'uppercase',
              }}
            >
              MASTERED
            </span>
          </div>

          <span
            style={{
              fontFamily: 'monospace',
              fontSize: '16px',
              textTransform: 'uppercase',
            }}
          >
            SERVER-VERIFIED PROGRESS
          </span>
        </div>

        {/* Bottom: Top 3 Section ProgressBlocks */}
        <div style={{ display: 'flex', gap: '20px', width: '100%' }}>
          {topThree.map((sec) => {
            const displayCells: ProgressCellState[] =
              sec.cells.length > 0 ? sec.cells.slice(0, 12) : ['empty', 'empty', 'empty', 'empty']
            return (
              <div
                key={sec.section.id}
                style={{
                  display: 'flex',
                  flex: 1,
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '12px',
                  border: '4px solid #000000',
                  backgroundColor: '#F4F0E6',
                  padding: '14px 16px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '16px' }}>
                  <span
                    style={{
                      fontFamily: 'monospace',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                    }}
                  >
                    {sec.section.paddedNumber} · {sec.section.title.slice(0, 18).toUpperCase()}
                  </span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 700 }}>
                    {sec.counts.mastered}/{sec.counts.total}
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {displayCells.map((cellState, idx) => (
                    <div
                      key={idx}
                      style={{
                        width: '22px',
                        height: '22px',
                        border: '2px solid #000000',
                        backgroundColor: CELL_HEX[cellState] ?? '#F4F0E6',
                      }}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/**
 * Produces the 1200x630 PNG `ImageResponse` for a public user profile.
 */
export function createPublicProfileImageResponse(profile: PublicProfileData): ImageResponse {
  return new ImageResponse(renderPublicProfileOgElement(profile), {
    width: OG_IMAGE_WIDTH,
    height: OG_IMAGE_HEIGHT,
  })
}
