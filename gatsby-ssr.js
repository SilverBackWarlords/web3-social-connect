import React from "react";

// ES module export for Gatsby SSR
export const onRenderBody = ({ setHeadComponents }) => {
  setHeadComponents([
    /* Mastodon / Fediverse Creator Verification */
    <meta key="fediverse-creator" name="fediverse:creator" content="@geminidapp@mstdn.social" />,

    /* Google Tag Manager (gtag.js) */
    <script
      key="google-tag-manager"
      async
      src="https://www.googletagmanager.com/gtag/js?id=G-H1CE1JM74N"
    />,
    <script
      key="google-analytics-config"
      dangerouslySetInnerHTML={{
        __html: `
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', 'G-H1CE1JM74N');
        `,
      }}
    />,
  ]);
};
