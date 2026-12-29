import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom';

function BalanceLogo() {
  return (
    <svg className="brand-logo" viewBox="0 0 48 48" role="img" aria-label="Cán cân công lý">
      <path d="M24 7v31M14 40h20M17 12h14M24 7l-3 4h6l-3-4Z" />
      <path d="m12 14-6 12h12l-6-12Zm24 0-6 12h12l-6-12ZM6 26c1 4 3 6 6 6s5-2 6-6m12 0c1 4 3 6 6 6s5-2 6-6" />
    </svg>
  );
}

function Header() {
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" to="/" aria-label="Ôn Luật Sư, trang chủ">
          <BalanceLogo />
          <span>Ôn Luật Sư</span>
        </Link>
        <span className="header-caption">Ôn tập kiến thức luật sư</span>
      </div>
    </header>
  );
}

function formatDuration(minutes) {
  return `${minutes} phút`;
}

function TrangChu() {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedExam, setSelectedExam] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/exams', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Chưa tải được danh sách bộ đề. Vui lòng thử lại.');
        return response.json();
      })
      .then(setExams)
      .catch((fetchError) => {
        if (fetchError.name !== 'AbortError') setError(fetchError.message || 'Có lỗi khi kết nối máy chủ.');
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  return (
    <main className="home-main">
      <section className="welcome-block">
        <p className="eyebrow">THƯ VIỆN ÔN TẬP</p>
        <h1>Chọn bộ đề để bắt đầu</h1>
        <p className="welcome-copy">Luyện tập theo từng bộ đề, theo dõi thời gian và tiến độ của bạn.</p>
      </section>

      <section className="exam-section" aria-labelledby="exam-heading">
        <div className="section-heading">
          <div>
            <h2 id="exam-heading">Bộ đề</h2>
            <p>Chọn một đề để bắt đầu làm bài.</p>
          </div>
          {!loading && !error && <span className="exam-count">{exams.length} bộ đề</span>}
        </div>

        {loading && <div className="feedback-panel" role="status">Đang tải danh sách bộ đề…</div>}
        {!loading && error && (
          <div className="feedback-panel feedback-error" role="alert">
            <p>{error}</p>
            <button className="text-button" onClick={() => window.location.reload()}>Tải lại trang</button>
          </div>
        )}
        {!loading && !error && exams.length === 0 && (
          <div className="feedback-panel">Hiện chưa có bộ đề nào.</div>
        )}
        {!loading && !error && exams.length > 0 && (
          <div className="exam-grid">
            {exams.map((exam) => (
              <article className="exam-card" key={exam.id}>
                <div className="exam-card-top">
                  <span className="exam-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M6 3.75h8.5L19 8.25v12H6zM14 4v4.5h4.5M9 12h7M9 15.5h7" /></svg>
                  </span>
                  <span className="exam-label">BỘ ĐỀ</span>
                </div>
                <h3>{exam.title}</h3>
                <div className="exam-meta">
                  <span><strong>{exam.total_questions}</strong> câu hỏi</span>
                  <span className="meta-divider" aria-hidden="true" />
                  <span>{formatDuration(exam.duration_minutes)}</span>
                </div>
                <button className="exam-action" onClick={() => setSelectedExam(exam)}>
                  {exam.title}
                  <span aria-hidden="true">→</span>
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {selectedExam && <GuestNameDialog exam={selectedExam} onClose={() => setSelectedExam(null)} />}
    </main>
  );
}

function GuestNameDialog({ exam, onClose }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function startExam(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/attempts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exam_id: exam.id, name: name.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || 'Không thể bắt đầu bài thi. Vui lòng thử lại.');
      navigate(`/lam-bai/${data.id}`);
    } catch (requestError) {
      setError(requestError.message || 'Có lỗi khi kết nối máy chủ.');
      setSubmitting(false);
    }
  }

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === 'Escape' && !submitting) onClose();
    }
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [onClose, submitting]);

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !submitting && onClose()}>
      <section className="name-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <button className="dialog-close" type="button" onClick={onClose} aria-label="Đóng" disabled={submitting}>×</button>
        <p className="eyebrow">BẮT ĐẦU LÀM BÀI</p>
        <h2 id="dialog-title">{exam.title}</h2>
        <p className="dialog-summary">{exam.total_questions} câu hỏi · {formatDuration(exam.duration_minutes)}</p>
        <form onSubmit={startExam}>
          <label htmlFor="guest-name">Tên của bạn</label>
          <input
            id="guest-name"
            autoFocus
            autoComplete="name"
            maxLength="255"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nhập tên để bắt đầu"
          />
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button dialog-submit" type="submit" disabled={submitting || !name.trim()}>
            {submitting ? 'Đang chuẩn bị…' : 'Vào làm bài'}
          </button>
        </form>
      </section>
    </div>
  );
}

function formatTime(seconds) {
  const safeSeconds = Math.max(0, seconds);
  const minutes = Math.floor(safeSeconds / 60).toString().padStart(2, '0');
  const remainder = (safeSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

function LamBai() {
  const { attemptId } = useParams();
  const [attempt, setAttempt] = useState(null);
  const [examTitle, setExamTitle] = useState('');
  const [answers, setAnswers] = useState({});
  const [marked, setMarked] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [showPlus, setShowPlus] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const autoSubmitStarted = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/attempts/${attemptId}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(response.status === 404 ? 'Không tìm thấy lượt làm bài hoặc phiên đã hết hạn.' : 'Chưa tải được bài thi.');
        return response.json();
      })
      .then((data) => {
        setAttempt(data);
        setRemaining(Math.floor((new Date(data.deadline).getTime() - Date.now()) / 1000));
        setAnswers(data.answers || {});
        setMarked(data.marked || []);
        fetch('/api/exams', { signal: controller.signal })
          .then((response) => response.ok ? response.json() : [])
          .then((exams) => setExamTitle(exams.find((exam) => exam.id === data.exam_id)?.title || ''))
          .catch(() => {});
        const initialIndex = data.questions.findIndex((question) => answersHaveQuestion(data.answers, question.id));
        if (initialIndex >= 0) setSelectedIndex(initialIndex);
      })
      .catch((fetchError) => {
        if (fetchError.name !== 'AbortError') setError(fetchError.message || 'Có lỗi khi tải bài thi.');
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [attemptId]);

  useEffect(() => {
    if (!attempt || result) return undefined;
    const updateClock = () => setRemaining(Math.floor((new Date(attempt.deadline).getTime() - Date.now()) / 1000));
    updateClock();
    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, [attempt, result]);

  useEffect(() => {
    if (attempt && remaining <= 0 && !result && !autoSubmitStarted.current) {
      autoSubmitStarted.current = true;
      submitExam();
    }
  }, [attempt, remaining, result]);

  const currentQuestion = attempt?.questions[selectedIndex];
  const finishedByTime = remaining <= 0;
  const answeredCount = useMemo(() => Object.keys(answers).length, [answers]);

  async function persist(nextAnswers, nextMarked) {
    setError('');
    const response = await fetch(`/api/attempts/${attemptId}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers: nextAnswers, marked: nextMarked }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.detail || 'Không thể tự lưu thay đổi.');
    }
  }

  function chooseAnswer(questionId, optionIndex) {
    if (finishedByTime || result) return;
    const next = { ...answers, [questionId]: optionIndex };
    setAnswers(next);
    setSaving(true);
    persist(next, marked).catch((saveError) => setError(saveError.message)).finally(() => setSaving(false));
  }

  function toggleMarked(questionId) {
    if (finishedByTime || result) return;
    const next = marked.includes(questionId) ? marked.filter((id) => id !== questionId) : [...marked, questionId];
    setMarked(next);
    setSaving(true);
    persist(answers, next).catch((saveError) => setError(saveError.message)).finally(() => setSaving(false));
  }

  function goToQuestion(index) {
    if (index >= (attempt?.questions.length || 0)) setShowPlus(true);
    else if (index >= 0) setSelectedIndex(index);
  }

  function clearAnswer() {
    if (!currentQuestion || finishedByTime || result) return;
    const next = { ...answers };
    delete next[currentQuestion.id];
    setAnswers(next);
    setSaving(true);
    persist(next, marked).catch((saveError) => setError(saveError.message)).finally(() => setSaving(false));
  }

  async function saveAnswers() {
    setSaving(true);
    setError('');
    try {
      const response = await fetch(`/api/attempts/${attemptId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers, marked }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.detail || 'Không thể lưu câu trả lời.');
      }
    } catch (requestError) {
      setError(requestError.message || 'Có lỗi khi lưu câu trả lời.');
    } finally {
      setSaving(false);
    }
  }

  async function submitExam() {
    setSaving(true);
    setError('');
    try {
      if (!finishedByTime) {
        const saveResponse = await fetch(`/api/attempts/${attemptId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answers, marked }),
        });
        if (!saveResponse.ok && saveResponse.status !== 409) {
          const data = await saveResponse.json().catch(() => ({}));
          throw new Error(data.detail || 'Không thể lưu câu trả lời trước khi nộp.');
        }
      }
      const response = await fetch(`/api/attempts/${attemptId}/submit`, { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || 'Không thể nộp bài.');
      setResult(data);
      setShowConfirm(false);
    } catch (requestError) {
      setError(requestError.message || 'Có lỗi khi nộp bài.');
    } finally {
      setSaving(false);
    }
  }

  async function retryExam() {
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/attempts', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exam_id: attempt.exam_id, name: attempt.guest_name || '' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || 'Không thể tạo lượt làm mới.');
      window.location.assign(`/lam-bai/${data.id}`);
    } catch (retryError) {
      setError(retryError.message || 'Không thể tạo lượt làm mới.');
      setSaving(false);
    }
  }

  if (loading) return <main className="exam-main"><div className="feedback-panel" role="status">Đang tải bài thi…</div></main>;
  if (error && !attempt) return <main className="exam-main"><div className="feedback-panel feedback-error" role="alert">{error}</div><Link className="back-link" to="/">← Về trang chủ</Link></main>;

  return (
    <main className="exam-main">
      <Link className="back-link" to="/">← Danh sách bộ đề</Link>
      <div className="exam-workspace">
        <section className="work-main">
          <div className="work-heading">
            <div>
              <p className="eyebrow">ĐANG LÀM BÀI</p>
              <h1>{examTitle || `Bài thi #${attempt?.id}`}</h1>
            </div>
            <div className={`timer ${finishedByTime && !result ? 'timer-expired' : ''}`} aria-live="polite">
              <span>Thời gian còn lại</span>
              <strong>{formatTime(remaining)}</strong>
            </div>
          </div>

          {error && <p className="inline-error" role="alert">{error}</p>}
          {result ? (
            <section className="result-card" aria-live="polite">
              <p className="eyebrow">ĐÃ NỘP BÀI</p>
              <h2>Kết quả của bạn</h2>
              <div className="result-score">{Number(result.score).toFixed(2)}<span>/ 10</span></div>
              <p>Đúng {result.correct_count} / {result.total_accessible} câu được mở.</p>
              <div className="result-actions">
                <button className="primary-button" type="button" onClick={retryExam} disabled={saving}>{saving ? 'Đang tạo lượt mới…' : 'Làm lại đề này'}</button>
                <Link className="secondary-button result-home" to="/">Về trang chủ</Link>
              </div>
            </section>
          ) : (
            <>
              {finishedByTime && <p className="time-warning" role="status">Đã hết giờ. Hãy nộp bài để xem kết quả.</p>}
              <div className="question-progress">
                <span>Câu {selectedIndex + 1} / {attempt?.accessible_questions || 0}</span>
                <span>Đã trả lời {answeredCount}</span>
              </div>
              {currentQuestion && (
                <section className="question-card">
                  <div className="question-card-top">
                    <span className="question-number">Câu {currentQuestion.position}</span>
                    <button
                      className={`mark-button ${marked.includes(currentQuestion.id) ? 'is-marked' : ''}`}
                      onClick={() => toggleMarked(currentQuestion.id)}
                      disabled={finishedByTime}
                      type="button"
                    >
                      {marked.includes(currentQuestion.id) ? '★ Đã đánh dấu' : '☆ Đánh dấu'}
                    </button>
                  </div>
                  <h2>{currentQuestion.content}</h2>
                  <div className="answer-list">
                    {currentQuestion.options.map((option, index) => (
                      <label className={`answer-option ${answers[currentQuestion.id] === index ? 'is-selected' : ''}`} key={`${currentQuestion.id}-${index}`}>
                        <input
                          type="radio"
                          name={`question-${currentQuestion.id}`}
                          value={index}
                          checked={answers[currentQuestion.id] === index}
                          onChange={() => chooseAnswer(currentQuestion.id, index)}
                          disabled={finishedByTime}
                        />
                        <span className="option-letter">{String.fromCharCode(65 + index)}</span>
                        <span>{option}</span>
                      </label>
                    ))}
                  </div>
                </section>
              )}
              <div className="question-controls">
                <button className="secondary-button" type="button" onClick={() => goToQuestion(selectedIndex - 1)}>Câu trước</button>
                <button className="secondary-button" type="button" onClick={clearAnswer}>Bỏ chọn</button>
                <button className="secondary-button" type="button" onClick={() => goToQuestion(selectedIndex + 1)}>Câu sau</button>
                <button className="secondary-button" type="button" onClick={() => toggleMarked(currentQuestion?.id)}>
                  {marked.includes(currentQuestion?.id) ? 'Bỏ đánh dấu' : 'Đánh dấu câu này'}
                </button>
              </div>
              <div className="submit-row">
                <button className="text-button" type="button" onClick={saveAnswers} disabled={saving || finishedByTime}>
                  {saving ? 'Đang lưu…' : 'Lưu tiến độ'}
                </button>
                <button className="primary-button" type="button" onClick={() => setShowConfirm(true)} disabled={saving}>
                  {saving ? 'Đang xử lý…' : 'Nộp bài'}
                </button>
              </div>
            </>
          )}
        </section>

        {!result && (
          <aside className="question-sidebar" aria-label="Danh sách câu hỏi">
            <h2>Câu hỏi</h2>
            <p>Chọn số câu để chuyển nhanh.</p>
            <div className="question-index-list">
              {attempt?.questions.map((question, index) => (
                <button
                  key={question.id}
                  type="button"
                  className={`question-index ${answers[question.id] !== undefined ? 'is-answered' : ''} ${marked.includes(question.id) ? 'is-marked' : ''} ${selectedIndex === index ? 'is-current' : ''}`}
                  onClick={() => goToQuestion(index)}
                  aria-label={`Câu ${question.position}${answers[question.id] !== undefined ? ', đã trả lời' : ''}${marked.includes(question.id) ? ', đã đánh dấu' : ''}`}
                  aria-current={selectedIndex === index ? 'step' : undefined}
                >
                  {question.position}
                </button>
              ))}
              {Array.from({ length: Math.max(0, (attempt?.total_questions || 0) - (attempt?.questions.length || 0)) }, (_, offset) => (
                <button key={`locked-${offset}`} type="button" className="question-index is-locked" onClick={() => setShowPlus(true)} aria-label={`Câu ${ (attempt?.questions.length || 0) + offset + 1 }, bị khóa`}>
                  <span aria-hidden="true">⌑</span>
                </button>
              ))}
            </div>
            <div className="sidebar-legend">
              <span><i className="legend-swatch" /> Chưa làm</span>
              <span><i className="legend-swatch answered" /> Đã chọn</span>
              <span><i className="legend-swatch flagged" /> Đánh dấu</span>
              {attempt && attempt.total_questions > attempt.questions.length && <span><i className="legend-swatch locked">⌑</i> Bị khóa</span>}
            </div>
          </aside>
        )}
      </div>
      {showPlus && <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setShowPlus(false)}>
        <section className="name-dialog plus-dialog" role="dialog" aria-modal="true" aria-labelledby="plus-title">
          <button className="dialog-close" type="button" onClick={() => setShowPlus(false)} aria-label="Đóng">×</button>
          <h2 id="plus-title">Nâng cấp Plus để làm tiếp</h2>
          <p className="dialog-summary">Các câu tiếp theo dành cho thành viên Plus.</p>
          <button className="primary-button" type="button" onClick={() => setShowPlus(false)}>Đóng</button>
        </section>
      </div>}
      {showConfirm && <div className="dialog-backdrop" role="presentation">
        <section className="name-dialog" role="dialog" aria-modal="true" aria-labelledby="submit-title">
          <button className="dialog-close" type="button" onClick={() => setShowConfirm(false)} aria-label="Đóng">×</button>
          <p className="eyebrow">XÁC NHẬN NỘP BÀI</p>
          <h2 id="submit-title">Bạn còn {Math.max(0, (attempt?.accessible_questions || 0) - answeredCount)} câu chưa làm</h2>
          <p className="dialog-summary">Sau khi nộp, bạn sẽ xem được kết quả của lượt làm này.</p>
          <div className="result-actions">
            <button className="secondary-button" type="button" onClick={() => setShowConfirm(false)}>Tiếp tục làm</button>
            <button className="primary-button" type="button" onClick={() => submitExam(false)} disabled={saving}>{saving ? 'Đang nộp…' : 'Xác nhận nộp bài'}</button>
          </div>
        </section>
      </div>}
    </main>
  );
}

function answersHaveQuestion(answers, questionId) {
  return Object.hasOwn(answers || {}, questionId);
}

function App() {
  return (
    <div className="page-shell">
      <Header />
      <Routes>
        <Route path="/" element={<TrangChu />} />
        <Route path="/lam-bai/:attemptId" element={<LamBai />} />
        <Route path="*" element={<TrangChu />} />
      </Routes>
      <footer className="site-footer">Ôn Luật Sư · Học tập và ôn luyện</footer>
    </div>
  );
}

export default App;
