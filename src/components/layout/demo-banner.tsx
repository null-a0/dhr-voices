export function DemoBanner() {
  return (
    <div className="on-sign no-print bg-sign px-[max(3vw,12px)] py-2 text-sm text-[#111]">
      Demo mode: Firebase isn&apos;t connected yet, so stories are saved on this device only and the AI uses offline
      backups. Add the Firebase keys to .env.local (see .env.example) to connect.
    </div>
  );
}
