'use client';

export function openRoom() {
  try {
    localStorage.setItem('dagi-view', 'room');
  } catch {}
  document.documentElement.setAttribute('data-room', 'boot');
  window.dispatchEvent(new Event('dagi:room'));
}

export default function RoomButton({ className, variant }: { className?: string; variant?: 'card' }) {
  if (variant === 'card') {
    return (
      <button type="button" className={className} onClick={openRoom}>
        <span className="hero-room-title">Step into my room</span>
        <span className="hero-room-note">
          A 3D version of this page: my desk, with every project, skill and my CV on it.
        </span>
      </button>
    );
  }
  return (
    <button type="button" className={className} onClick={openRoom}>
      Open the 3D room
    </button>
  );
}
