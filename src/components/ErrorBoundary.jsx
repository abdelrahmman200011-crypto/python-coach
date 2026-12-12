// لو أي صفحة وقعت بسبب خطأ: بدل شاشة بيضا، Tyko بيقول «حصلت حاجة» وزرار يرجّع التطبيق
import { Component } from 'react';
import Tyko from './Tyko.jsx';
import { logError } from '../lib/errorLog.js';

export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('app crash', error, info?.componentStack); logError(error, 'crash', info?.componentStack); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="crash">
        <div className="card">
          <Tyko mood="surprised" size={110} />
          <h2>حصلت حاجة غريبة 😅</h2>
          <p className="muted">ماتقلقش، كل حاجة عملتها محفوظة. دوس تحت والتطبيق هيرجع على طول.</p>
          <button className="btn primary" onClick={() => { window.location.hash = '#/'; window.location.reload(); }}>رجّع التطبيق</button>
        </div>
      </div>
    );
  }
}
