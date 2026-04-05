import { css } from "@emotion/css";
import { colors, typo } from "../shared/design";

export default function BonjourPage() {
  return (
    <div className={containerStyle}>
      <h1 className={titleStyle}>Bonjour</h1>
    </div>
  );
}

const containerStyle = css({
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  minHeight: "100vh",
  backgroundColor: colors.bgBase,
});

const titleStyle = css({
  fontSize: typo.sizes.xxl,
  fontWeight: typo.weights.bold,
  color: colors.textPrimary,
});
