import { useId, useState } from "react";
import Icon from "./Icon";

function TextField({ icon, label, id, type = "text", className = "", ...props }) {
  const autoId = useId();
  const inputId = id || autoId;
  const [shown, setShown] = useState(false);
  const isPassword = type === "password";

  const classes = ["field"];
  if (!icon) classes.push("no-icon");
  if (isPassword) classes.push("has-toggle");
  if (className) classes.push(className);

  const inputEl = (
    <div className={classes.join(" ")}>
      {icon && (
        <span className="field-icon">
          <Icon name={icon} />
        </span>
      )}
      <input
        id={inputId}
        type={isPassword && shown ? "text" : type}
        {...props}
      />
      {isPassword && (
        <button
          type="button"
          className="field-toggle"
          onClick={() => setShown(!shown)}
          aria-label={shown ? "Hide password" : "Show password"}
        >
          <Icon name={shown ? "eyeOff" : "eye"} />
        </button>
      )}
    </div>
  );

  if (!label) {
    return inputEl;
  }

  return (
    <div className="field-group">
      <label className="field-label" htmlFor={inputId}>
        {label}
      </label>
      {inputEl}
    </div>
  );
}

export default TextField;
