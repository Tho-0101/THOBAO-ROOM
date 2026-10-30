
import React from "react";
import { Button } from "antd";
import { useNavigate } from "react-router-dom";
import "./index.css";

function GoBack({ fallback = "/" }) {
  const navigate = useNavigate();

  const handleGoBack = () => {
    const index = window.history.state?.idx;

    if (typeof index === "number" && index > 0) {
      navigate(-1);
    } else {
      navigate(fallback, { replace: true });
    }
  };

  return (
    <Button
      className="go-back-button"
      size="large"
      onClick={handleGoBack}
    >
      ← Quay lại
    </Button>
  );
}

export default GoBack;
