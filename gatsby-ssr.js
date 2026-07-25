import React from "react";

// FIXED: Converted to clean ES module exports to satisfy package boundaries
export const onRenderBody = ({ setHeadComponents }) => {
  setHeadComponents([
    <meta key="fediverse-creator" name="fediverse:creator" content="@geminidapp@mstdn.social" />
  ]);
};
