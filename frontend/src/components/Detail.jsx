import Icon from "./Icon";

function Detail({ icon, label, value, mono = false }) {
  return (
    <div className="detail">
      <div className="detail-icon-box">
        <Icon name={icon} />
      </div>
      <div className="detail-text">
        <div className="detail-label">{label}</div>
        <div className={`detail-value ${mono ? "mono" : ""}`.trim()}>{value}</div>
      </div>
    </div>
  );
}

export default Detail;
