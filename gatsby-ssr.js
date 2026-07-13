const React = require("react");

exports.onRenderBody = ({ setHeadComponents }) => {
  setHeadComponents([
    <meta key="fediverse-creator" name="fediverse:creator" content="@geminidapp@mstdn.social" />
  ]);
};
