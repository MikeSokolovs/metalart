export function Logo() {
  return (
    <span className="logo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-mark.svg" alt="" width={30} height={30} />
      <span className="logoWord" aria-label="MetālaBilde">
        Metāla<b>Bilde</b>
      </span>
    </span>
  );
}
