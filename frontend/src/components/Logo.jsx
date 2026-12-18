function Logo({ size = 36, withWordmark = false, compact = false, className = "" }) {
  const icon = (
    <span
      className="logo-mark"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <img
        src="/images/logo-mark.png"
        alt=""
        className="logo-light"
        width={size}
        height={size}
      />
      <img
        src="/images/logo-mark-dark.png"
        alt=""
        className="logo-dark"
        width={size}
        height={size}
      />
    </span>
  );

  if (!withWordmark) {
    return icon;
  }

  return (
    <span className={`brand-lockup ${compact ? "compact" : ""} ${className}`.trim()}>
      {icon}
      <span className="brand-wordmark">
        <span className="brand-wordmark-top">CONTACT MANAGEMENT</span>
        <span className="brand-wordmark-sub">SYSTEM</span>
      </span>
    </span>
  );
}

export default Logo;
