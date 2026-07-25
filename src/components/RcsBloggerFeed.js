import React from "react"
import { graphql, useStaticQuery } from "gatsby"

export const RcsBloggerFeed = () => {
  // Queries your live un-corrupted RSS data nodes processed by gatsby-config
  const data = useStaticQuery(graphql`
    query {
      allRcsBloggerSignals {
        nodes {
          title
          content
          link
          pubDate
        }
      }
    }
  `)

  const posts = data?.allRcsBloggerSignals?.nodes || [];

  if (posts.length === 0) {
    return (
      <div className="nara-panel" style={{ border: '1px dashed #2e3b4e', padding: '25px', borderRadius: '8px', color: '#8a99ad', fontFamily: 'Share Tech Mono, monospace', textAlign: 'center' }}>
        🛰️ SYSTEM UPDATE LOGS IN TRANSIT... DATA MATRIX RE-INDEXING NATIVELY.
      </div>
    );
  }

  return (
    <div style={{ width: '100%', boxSizing: 'border-box' }}>
      {posts.slice(0, 1).map((post, index) => (
        <div 
          key={index} 
          className="nara-panel" 
          style={{ border: '2px solid #D4AF37', background: '#090d1a', padding: '30px', borderRadius: '8px', marginBottom: '25px', boxShadow: '0 0 20px rgba(212,175,55,0.15)', boxSizing: 'border-box' }}
        >
          <h2 style={{ color: '#D4AF37', marginTop: 0, textTransform: 'uppercase', fontSize: '1.4rem', borderBottom: '1px solid #2e3b4e', paddingBottom: '12px', fontFamily: 'Share Tech Mono, monospace', letterSpacing: '1px', fontWeight: '900' }}>
            🔱 LATEST SOVEREIGN SIGNAL: {post.title}
          </h2>
          
          <div 
            style={{ color: '#ffffff', fontSize: '1.05rem', lineHeight: '1.7', fontWeight: 'bold', fontFamily: 'Share Tech Mono, monospace', margin: '20px 0' }}
            dangerouslySetInnerHTML={{ __html: post.content }} 
          />
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '20px', borderTop: '1px dashed rgba(212,175,55,0.3)', paddingTop: '15px' }}>
            <span style={{ fontSize: '0.8rem', color: '#8a99ad', fontFamily: 'Share Tech Mono, monospace' }}>
              LOG_DATE: {new Date(post.pubDate).toLocaleDateString()}
            </span>
            <a 
              href={post.link} 
              target="_blank" 
              rel="noopener noreferrer"
              style={{ display: 'inline-flex', border: '1px solid #00f0ff', padding: '8px 16px', color: '#00f0ff', textTransform: 'uppercase', fontWeight: 'bold', borderRadius: '4px', textDecoration: 'none', fontSize: '0.8rem', fontFamily: 'Share Tech Mono, monospace', background: 'rgba(0,240,255,0.02)' }}
            >
              Open Live Ledger Node 🔗
            </a>
          </div>
        </div>
      ))}
    </div>
  )
}

export default RcsBloggerFeed;
