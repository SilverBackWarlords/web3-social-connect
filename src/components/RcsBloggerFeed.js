import React from "react"
import { graphql, useStaticQuery } from "gatsby"

export const RcsBloggerFeed = () => {
  // Option 2: Pull the live RSS text streams straight from your updated gatsby-config
  const data = useStaticQuery(graphql`
    query {
      allFeedRcsBloggerSignals {
        nodes {
          title
          content
        }
      }
    }
  `)

  return (
    <div className="nara-panel" style={{ border: '1px solid #D4AF37', background: '#03060f', padding: '25px', borderRadius: '8px', marginBottom: '25px', boxSizing: 'border-box', width: '100%' }}>
      {data.allFeedRcsBloggerSignals.nodes.slice(0, 1).map((post, index) => (
        <div key={index} style={{ fontFamily: 'Share Tech Mono, monospace' }}>
          <h2 style={{ color: '#D4AF37', marginTop: 0, textTransform: 'uppercase', fontSize: '1.4rem', borderBottom: '1px solid #2e3b4e', paddingBottom: '10px' }}>
            {post.title}
          </h2>
          <div 
            style={{ color: '#ffffff', fontSize: '1rem', lineHeight: '1.7', fontWeight: 'bold' }}
            dangerouslySetInnerHTML={{ __html: post.content }} 
          />
        </div>
      ))}
    </div>
  )
}

export default RcsBloggerFeed;
