import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import "./App.css";

const employees = [
  { id: 1, name: "Aarav Sharma", email: "aarav@crystal.com", department: "Engineering" },
  { id: 2, name: "Priya Das", email: "priya@crystal.com", department: "Design" },
  { id: 3, name: "Rahul Verma", email: "rahul@crystal.com", department: "Marketing" },
  { id: 4, name: "Sneha Roy", email: "sneha@crystal.com", department: "Engineering" },
  { id: 5, name: "Arjun Mehta", email: "arjun@crystal.com", department: "Engineering" },
  { id: 6, name: "Ananya Sen", email: "ananya@crystal.com", department: "Design" },
  { id: 7, name: "Rohan Gupta", email: "rohan@crystal.com", department: "Sales" },
  { id: 8, name: "Ishita Roy", email: "ishita@crystal.com", department: "Human Resources" },
  { id: 9, name: "Karan Malhotra", email: "karan@crystal.com", department: "Finance" },
  { id: 10, name: "Meera Nair", email: "meera@crystal.com", department: "Operations" },
  { id: 11, name: "Aditya Bose", email: "aditya@crystal.com", department: "Engineering" },
  { id: 12, name: "Kavya Iyer", email: "kavya@crystal.com", department: "Product" },
  { id: 13, name: "Vikram Singh", email: "vikram@crystal.com", department: "Marketing" },
  { id: 14, name: "Diya Mukherjee", email: "diya@crystal.com", department: "Design" },
  { id: 15, name: "Siddharth Jain", email: "siddharth@crystal.com", department: "Sales" },
  { id: 16, name: "Pooja Menon", email: "pooja@crystal.com", department: "Human Resources" },
  { id: 17, name: "Neel Banerjee", email: "neel@crystal.com", department: "Engineering" },
  { id: 18, name: "Tanya Kapoor", email: "tanya@crystal.com", department: "Finance" },
  { id: 19, name: "Kabir Das", email: "kabir@crystal.com", department: "Operations" },
  { id: 20, name: "Riya Chatterjee", email: "riya@crystal.com", department: "Product" },
];

function App() {
  const [user, setUser] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState("");
  const [employeeId, setEmployeeId] = useState(1);
  const [aiEmployeeId, setAiEmployeeId] = useState(1);
  const [quality, setQuality] = useState(3);
  const [attendance, setAttendance] = useState(3);
  const [teamwork, setTeamwork] = useState(3);
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiResult, setAiResult] = useState(null);
  const [managerPeriod, setManagerPeriod] = useState("current");

  async function runAI(action, payload = {}) {
    setAiLoading(true);
    setAiError("");
    setAiResult(null);

    const { data, error } = await supabase.functions.invoke(
      "performance-insights",
      { body: { action, ...payload } }
    );

    setAiLoading(false);

    if (error) {
      setAiError(error.message || "Could not connect to the AI service.");
      return;
    }
    if (data?.error) {
      setAiError(data.error);
      return;
    }
    setAiResult(data);
  }

  // Load reviews from Supabase when the app starts.
  useEffect(() => {
    async function fetchReviews() {
      setLoading(true);
      setDbError("");

      const { data, error } = await supabase
        .from("reviews")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        setDbError(error.message);
        setReviews([]);
      } else {
        const formattedReviews = (data || []).map((row) => ({
          id: row.id,
          employeeId: row.employee_id,
          employeeName: row.employee_name,
          employeeEmail: row.employee_email,
          department: row.department,
          quality: row.quality,
          attendance: row.attendance,
          teamwork: row.teamwork,
          comment: row.comment,
          month: row.review_month,
          date: row.created_at,
        }));

        setReviews(formattedReviews);
      }

      setLoading(false);
    }

    fetchReviews();
  }, []);

  function login(role, employee = null) {
    setUser({ role, employee });
    setMessage("");
  }

  function logout() {
    setUser(null);
    setMessage("");
    setDbError("");
  }

  async function submitReview(e) {
    e.preventDefault();
    setMessage("");
    setDbError("");

    if (!comment.trim()) {
      setMessage("Please enter feedback before submitting.");
      return;
    }

    const selectedEmployee = employees.find(
      (emp) => emp.id === employeeId
    );

    if (!selectedEmployee) {
      setMessage("Please select a valid employee.");
      return;
    }

    const reviewMonth = new Date().toLocaleString("en-US", {
      month: "long",
      year: "numeric",
    });

    setSaving(true);

    const { data, error } = await supabase
      .from("reviews")
      .insert([
        {
          employee_id: employeeId,
          employee_name: selectedEmployee.name,
          employee_email: selectedEmployee.email,
          department: selectedEmployee.department,
          quality: Number(quality),
          attendance: Number(attendance),
          teamwork: Number(teamwork),
          comment: comment.trim(),
          review_month: reviewMonth,
        },
      ])
      .select()
      .single();

    setSaving(false);

    if (error) {
      if (error.code === "23505") {
        setMessage("This employee already has a review for this month.");
      } else {
        setDbError(error.message);
      }
      return;
    }

    const newReview = {
      id: data.id,
      employeeId: data.employee_id,
      employeeName: data.employee_name,
      employeeEmail: data.employee_email,
      department: data.department,
      quality: data.quality,
      attendance: data.attendance,
      teamwork: data.teamwork,
      comment: data.comment,
      month: data.review_month,
      date: data.created_at,
    };

    setReviews((previous) => [newReview, ...previous]);
    setComment("");
    setQuality(3);
    setAttendance(3);
    setTeamwork(3);

    // Automatically move to the next employee who has not yet been
    // reviewed for the current month. Wrap around to the beginning.
    const reviewedEmployeeIds = new Set(
      [...reviews, newReview]
        .filter((review) => review.month === reviewMonth)
        .map((review) => review.employeeId)
    );
    const currentIndex = employees.findIndex((emp) => emp.id === employeeId);
    const nextEmployee = [
      ...employees.slice(currentIndex + 1),
      ...employees.slice(0, currentIndex + 1),
    ].find((emp) => !reviewedEmployeeIds.has(emp.id));

    if (nextEmployee) {
      setEmployeeId(nextEmployee.id);
      setMessage(`Review saved for ${selectedEmployee.name}. Next employee: ${nextEmployee.name}.`);
    } else {
      setMessage("Review saved successfully! All 20 employees have been reviewed for this month.");
    }
  }

  if (loading) {
    return <div className="loading-screen">Loading reviews...</div>;
  }

  if (!user) {
    return (
      <div className="login-page">
        <div className="login-card">
          <div className="brand-icon">C</div>
          <h1>Crystal People</h1>
          <p className="muted">Employee Performance Management</p>

          <div className="login-divider" />

          <h2>Welcome back</h2>
          <p className="muted">Choose an account to continue</p>

          <button className="login-option" onClick={() => login("manager")}>
            <span className="option-icon">M</span>
            <span>
              <strong>Manager Login</strong>
              <small>Manage employee performance</small>
            </span>
            <span className="arrow">→</span>
          </button>

          {employees.map((employee) => (
            <button
              className="login-option"
              key={employee.id}
              onClick={() => login("employee", employee)}
            >
              <span className="option-icon employee-icon">
                {employee.name.charAt(0)}
              </span>
              <span>
                <strong>{employee.name}</strong>
                <small>{employee.email}</small>
              </span>
              <span className="arrow">→</span>
            </button>
          ))}

          {dbError && (
            <p className="form-message database-error">
              Database error: {dbError}
            </p>
          )}

          <p className="login-footer">Crystal Group · Internal Platform</p>
        </div>
      </div>
    );
  }

  if (user.role === "manager") {
    const currentMonth = new Date().toLocaleString("en-US", {
      month: "long",
      year: "numeric",
    });

    // Use the review month (rather than the row creation timestamp) so the
    // selected period follows the month the manager actually evaluated.
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const threeMonthStart = new Date(now.getFullYear(), now.getMonth() - 2, 1);

    const getReviewMonthDate = (review) => {
      const parsed = new Date(`${review.month} 1`);
      return Number.isNaN(parsed.getTime()) ? new Date(review.date) : parsed;
    };

    const periodReviews = reviews.filter((review) => {
      if (managerPeriod === "all") return true;
      const reviewMonthDate = getReviewMonthDate(review);
      if (managerPeriod === "current") {
        return reviewMonthDate.getFullYear() === monthStart.getFullYear() &&
          reviewMonthDate.getMonth() === monthStart.getMonth();
      }
      return reviewMonthDate >= threeMonthStart && reviewMonthDate <= now;
    });

    const scoreForReview = (review) =>
      (Number(review.quality) + Number(review.attendance) + Number(review.teamwork)) / 3;

    const averageOf = (items) => items.length
      ? items.reduce((sum, review) => sum + scoreForReview(review), 0) / items.length
      : null;

    const teamAverage = averageOf(periodReviews);
    const reviewedEmployeeIds = new Set(periodReviews.map((review) => review.employeeId));
    const completedCount = managerPeriod === "current"
      ? employees.filter((emp) => periodReviews.some((review) => review.employeeId === emp.id)).length
      : reviewedEmployeeIds.size;
    const pendingCount = managerPeriod === "current" ? employees.length - completedCount : null;

    const departmentStats = [...new Set(employees.map((emp) => emp.department))].map((department) => {
      const departmentReviews = periodReviews.filter((review) => review.department === department);
      return {
        department,
        average: averageOf(departmentReviews),
        reviewCount: departmentReviews.length,
        employeeCount: employees.filter((emp) => emp.department === department).length,
      };
    });

    const employeeStats = employees.map((emp) => {
      const employeePeriodReviews = periodReviews.filter((review) => review.employeeId === emp.id);
      const latest = employeePeriodReviews[0];
      return {
        ...emp,
        average: averageOf(employeePeriodReviews),
        quality: employeePeriodReviews.length
          ? employeePeriodReviews.reduce((sum, review) => sum + Number(review.quality), 0) / employeePeriodReviews.length
          : null,
        attendance: employeePeriodReviews.length
          ? employeePeriodReviews.reduce((sum, review) => sum + Number(review.attendance), 0) / employeePeriodReviews.length
          : null,
        teamwork: employeePeriodReviews.length
          ? employeePeriodReviews.reduce((sum, review) => sum + Number(review.teamwork), 0) / employeePeriodReviews.length
          : null,
        reviewCount: employeePeriodReviews.length,
        latestDate: latest?.date,
      };
    }).sort((a, b) => (b.average ?? -1) - (a.average ?? -1));

    const topPerformers = employeeStats.filter((emp) => emp.average !== null).slice(0, 5);
    const periodLabel = managerPeriod === "current"
      ? "Current month"
      : managerPeriod === "last3"
        ? "Last 3 months"
        : "All time";

    return (
      <div className="app-layout">
        <header className="topbar">
          <div className="brand">
            <span className="brand-icon small-brand">C</span>
            <span>Crystal People</span>
          </div>
          <div className="topbar-right">
            <span className="role-label">Manager</span>
            <button className="logout-btn" onClick={logout}>Logout ↗</button>
          </div>
        </header>

        <main className="dashboard">
          {dbError && (
            <div className="form-message database-error">
              Database error: {dbError}
            </div>
          )}

          <div className="manager-hero">
            <div>
              <p className="eyebrow">MANAGEMENT / OVERVIEW</p>
              <h1>Manager Dashboard</h1>
              <p className="muted">A clear view of team performance, review progress and development.</p>
              <div className="hero-meta"><span className="hero-live-dot" /> Reporting period: <strong>{periodLabel}</strong></div>
            </div>
            <div className="period-control">
              <label htmlFor="manager-period">Performance period</label>
              <select id="manager-period" className="period-select" value={managerPeriod} onChange={(e) => setManagerPeriod(e.target.value)}>
                <option value="current">Current month</option>
                <option value="last3">Last 3 months</option>
                <option value="all">All time</option>
              </select>
            </div>
          </div>

          <div className="stats-grid manager-stats-grid">
            <div className="stat-card manager-stat-card">
              <span className="stat-title">Total Employees</span>
              <strong>{employees.length}</strong>
              <span className="stat-note">Across {departmentStats.length} departments</span>
            </div>
            <div className="stat-card manager-stat-card">
              <span className="stat-title">Reviews in Period</span>
              <strong>{periodReviews.length}</strong>
              <span className="stat-note">{periodLabel}</span>
            </div>
            <div className="stat-card manager-stat-card">
              <span className="stat-title">Average Performance</span>
              <strong>{teamAverage === null ? "—" : `${teamAverage.toFixed(1)}/5`}</strong>
              <span className="stat-note">Average of available review scores</span>
            </div>
            <div className="stat-card manager-stat-card">
              <span className="stat-title">{managerPeriod === "current" ? "Pending Reviews" : "Employees Reviewed"}</span>
              <strong>{managerPeriod === "current" ? pendingCount : reviewedEmployeeIds.size}</strong>
              <span className="stat-note">{managerPeriod === "current" ? "Not reviewed this month" : `Out of ${employees.length} employees`}</span>
            </div>
          </div>

          <div className="manager-insights-grid">
            <section className="panel manager-panel">
              <div className="panel-heading">
                <div><h2>Department Performance</h2><p className="muted">Average scores by department · {periodLabel}</p></div>
                <span className="panel-icon">▥</span>
              </div>
              <div className="department-performance-list">
                {departmentStats.map((item) => (
                  <div className="department-performance-row" key={item.department}>
                    <div className="department-row-top">
                      <strong>{item.department}</strong>
                      <span>{item.average === null ? "No reviews" : `${item.average.toFixed(1)} / 5`}</span>
                    </div>
                    <div className="performance-track"><div className="performance-fill" style={{ width: `${item.average === null ? 0 : (item.average / 5) * 100}%` }} /></div>
                    <small>{item.reviewCount} {item.reviewCount === 1 ? "review" : "reviews"} · {item.employeeCount} employees</small>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel manager-panel progress-panel">
              <div className="panel-heading">
                <div><h2>Review Progress</h2><p className="muted">Employee coverage for the selected period</p></div>
                <span className="panel-icon">✓</span>
              </div>
              <div className="progress-number">{completedCount}<span> / {employees.length}</span></div>
              <p className="muted">{managerPeriod === "current" ? "Employees reviewed this month" : "Employees with at least one review"}</p>
              <div className="performance-track progress-track"><div className="performance-fill" style={{ width: `${(completedCount / employees.length) * 100}%` }} /></div>
              <div className="progress-legend"><span><i className="legend-dot completed-dot" /> Reviewed: {completedCount}</span>{managerPeriod === "current" && <span><i className="legend-dot pending-dot" /> Pending: {pendingCount}</span>}</div>
              <div className="progress-footnote">{managerPeriod === "current" ? `${pendingCount} employees still need a review for ${currentMonth}.` : "Progress counts employees with one or more reviews in this period."}</div>
            </section>
          </div>

          <section className="panel manager-panel ranking-panel">
            <div className="panel-heading">
              <div><h2>Top Performing Employees</h2><p className="muted">Ranked by average of quality, attendance and teamwork · {periodLabel}</p></div>
              <span className="panel-icon">★</span>
            </div>
            {topPerformers.length === 0 ? (
              <div className="empty-state">No review data available for this period.</div>
            ) : (
              <div className="ranking-table-wrap">
                <table className="ranking-table manager-ranking-table">
                  <thead><tr><th>Rank</th><th>Employee</th><th>Department</th><th>Average</th><th>Quality</th><th>Attendance</th><th>Teamwork</th></tr></thead>
                  <tbody>
                    {topPerformers.map((person, index) => (
                      <tr key={person.id}>
                        <td><span className={`rank-pill rank-${index + 1}`}>#{index + 1}</span></td>
                        <td><strong>{person.name}</strong><small className="table-subtext">{person.reviewCount} reviews</small></td>
                        <td>{person.department}</td>
                        <td><strong className="table-score">{person.average.toFixed(2)} / 5</strong></td>
                        <td>{person.quality.toFixed(1)}</td>
                        <td>{person.attendance.toFixed(1)}</td>
                        <td>{person.teamwork.toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="analysis-note">Scores are calculated from submitted reviews only. Employees without reviews in this period are not ranked.</p>
          </section>

          <section className="panel ai-panel">
            <div className="panel-heading">
              <div>
                <h2>AI Performance Insights</h2>
                <p className="muted">Use actual review data to understand individual and team performance.</p>
              </div>
              <span className="panel-icon">✧</span>
            </div>

            <div className="ai-actions">
              <div className="ai-action-card">
                <h3>Employee Analysis</h3>
                <p className="muted">Get a summary of strengths, improvement areas and performance trends.</p>
                <label htmlFor="ai-employee">Choose employee</label>
                <select
                  id="ai-employee"
                  value={aiEmployeeId}
                  onChange={(e) => { setAiEmployeeId(Number(e.target.value)); setAiResult(null); setAiError(""); }}
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
                <button
                  className="primary-btn"
                  type="button"
                  disabled={aiLoading}
                  onClick={() => {
                    const selected = employees.find((emp) => emp.id === aiEmployeeId);
                    runAI("employee_analysis", { employeeEmail: selected.email, months: 3 });
                  }}
                >
                  {aiLoading ? "Analysing..." : "Analyse Employee"}
                </button>
              </div>

              <div className="ai-action-card">
                <h3>Team Analysis</h3>
                <p className="muted">Calculate team rankings and identify shared strengths and focus areas.</p>
                <button
                  className="secondary-btn"
                  type="button"
                  disabled={aiLoading}
                  onClick={() => runAI("team_analysis", { months: 3 })}
                >
                  {aiLoading ? "Analysing..." : "Analyse Team"}
                </button>
              </div>
            </div>

            {aiLoading && <p className="ai-status">AI is analysing your review data. Please wait...</p>}
            {aiError && <p className="form-message database-error">{aiError}</p>}

            {aiResult?.action === "employee_analysis" && (
              <div className="ai-result">
                <h3>Employee Analysis</h3>
                <p>{aiResult.insights?.summary}</p>
                <div className="ai-result-grid">
                  <div><strong>Strengths</strong><ul>{(aiResult.insights?.strengths || []).map((item, i) => <li key={i}>{item}</li>)}</ul></div>
                  <div><strong>Areas to Improve</strong><ul>{(aiResult.insights?.improvements || []).map((item, i) => <li key={i}>{item}</li>)}</ul></div>
                  <div><strong>Recommendations</strong><ul>{(aiResult.insights?.recommendations || []).map((item, i) => <li key={i}>{item}</li>)}</ul></div>
                </div>
                <p><strong>Trend:</strong> {aiResult.insights?.trend}</p>
                <small>Based on {aiResult.reviewCount} review(s) from the last {aiResult.periodMonths} months.</small>
              </div>
            )}

            {aiResult?.action === "team_analysis" && (
              <div className="ai-result">
                <h3>Team Results · Last {aiResult.periodMonths} Months</h3>
                {aiResult.ranking?.length ? (
                  <div className="ai-ranking">
                    {aiResult.ranking.map((person, index) => (
                      <div className="ai-ranking-row" key={person.employeeEmail}>
                        <strong>#{index + 1} {person.employeeName}</strong>
                        <span>{person.averageScore.toFixed(2)} / 5</span>
                        <small>{person.reviewCount} review(s) · {person.department}</small>
                      </div>
                    ))}
                  </div>
                ) : <p>No reviews were found in this period.</p>}
                <h3>Team Summary</h3>
                <p>{aiResult.teamInsights?.overview}</p>
                <div className="ai-result-grid">
                  <div><strong>Strengths</strong><ul>{(aiResult.teamInsights?.strengths || []).map((item, i) => <li key={i}>{item}</li>)}</ul></div>
                  <div><strong>Focus Areas</strong><ul>{(aiResult.teamInsights?.focusAreas || []).map((item, i) => <li key={i}>{item}</li>)}</ul></div>
                  <div><strong>Recommendations</strong><ul>{(aiResult.teamInsights?.recommendations || []).map((item, i) => <li key={i}>{item}</li>)}</ul></div>
                </div>
                {(aiResult.teamInsights?.limitations || []).length > 0 && <p><strong>Data limitations:</strong> {aiResult.teamInsights.limitations.join(" ")}</p>}
                <small>Ranking is calculated from review scores. AI only explains the results; it does not make employment decisions.</small>
              </div>
            )}
          </section>

          <div className="content-grid">
            <section className="panel review-panel">
              <div className="panel-heading">
                <div>
                  <h2>Create Performance Review</h2>
                  <p className="muted">Evaluate an employee's monthly performance.</p>
                </div>
                <span className="panel-icon">✎</span>
              </div>

              <form onSubmit={submitReview}>
                <label htmlFor="employee">Select Employee</label>
                <select
                  id="employee"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(Number(e.target.value))}
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} — {emp.department}
                    </option>
                  ))}
                </select>

                <div className="score-heading">
                  <label>Performance Evaluation</label>
                  <span className="muted">Score: 1–5</span>
                </div>

                {[
                  ["Output Quality", quality, setQuality],
                  ["Attendance", attendance, setAttendance],
                  ["Teamwork", teamwork, setTeamwork],
                ].map(([title, value, setter]) => (
                  <div className="score-row" key={title}>
                    <span>{title}</span>
                    <select
                      aria-label={title}
                      value={value}
                      onChange={(e) => setter(Number(e.target.value))}
                    >
                      {[1, 2, 3, 4, 5].map((number) => (
                        <option value={number} key={number}>
                          {number} / 5
                        </option>
                      ))}
                    </select>
                  </div>
                ))}

                <label htmlFor="feedback">Manager Feedback</label>
                <textarea
                  id="feedback"
                  placeholder="Write specific feedback about the employee's performance..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows="5"
                />

                {message && <p className="form-message">{message}</p>}

                <button className="primary-btn" type="submit" disabled={saving}>
                  {saving ? "Saving review..." : "Submit Performance Review →"}
                </button>
              </form>
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Team Members</h2>
                  <p className="muted">Your employee directory</p>
                </div>
                <span className="panel-icon">♙</span>
              </div>

              <div className="team-list">
                {employees.map((emp) => {
                  const count = periodReviews.filter(
                    (review) => review.employeeId === emp.id
                  ).length;

                  return (
                    <div className="team-member" key={emp.id}>
                      <div className="avatar">{emp.name.charAt(0)}</div>
                      <div className="member-info">
                        <strong>{emp.name}</strong>
                        <small>{emp.department}</small>
                      </div>
                      <span className="review-count">{count} reviews</span>
                    </div>
                  );
                })}
              </div>

              <div className="recent-heading">
                <h3>Recent Reviews</h3>
              </div>

              {periodReviews.length === 0 ? (
                <p className="empty-state">No reviews submitted in this period.</p>
              ) : (
                periodReviews.slice(0, 4).map((review) => {
                  const emp = employees.find(
                    (item) => item.id === review.employeeId
                  );

                  return (
                    <div className="recent-review" key={review.id}>
                      <strong>{emp?.name || review.employeeName || "Employee"}</strong>
                      <span>{review.month}</span>
                      <small>
                        Average: {(
                          (review.quality + review.attendance + review.teamwork) / 3
                        ).toFixed(1)} / 5
                      </small>
                    </div>
                  );
                })
              )}
            </section>
          </div>
        </main>
      </div>
    );
  }

  const employeeReviews = reviews
    .filter((review) => review.employeeId === user.employee.id)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  const average =
    employeeReviews.length === 0
      ? "—"
      : (
          employeeReviews.reduce(
            (sum, review) =>
              sum + review.quality + review.attendance + review.teamwork,
            0
          ) /
          (employeeReviews.length * 3)
        ).toFixed(1);

  return (
    <div className="app-layout">
      <header className="topbar">
        <div className="brand">
          <span className="brand-icon small-brand">C</span>
          <span>Crystal People</span>
        </div>
        <div className="topbar-right">
          <span className="role-label">Employee</span>
          <button className="logout-btn" onClick={logout}>Logout ↗</button>
        </div>
      </header>

      <main className="dashboard">
        {dbError && (
          <div className="form-message database-error">
            Database error: {dbError}
          </div>
        )}

        <div className="welcome-section">
          <div>
            <p className="eyebrow">MY PERFORMANCE / OVERVIEW</p>
            <h1>Hello, {user.employee.name.split(" ")[0]}!</h1>
            <p className="muted">Here is your performance overview and feedback.</p>
          </div>
          <div className="avatar large-avatar">
            {user.employee.name.charAt(0)}
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-title">Average Performance</span>
            <strong>{average}</strong>
            <span className="stat-note">Out of 5.0</span>
          </div>
          <div className="stat-card">
            <span className="stat-title">Total Reviews</span>
            <strong>{employeeReviews.length}</strong>
            <span className="stat-note">Monthly evaluations</span>
          </div>
          <div className="stat-card">
            <span className="stat-title">Department</span>
            <strong className="department-value">{user.employee.department}</strong>
            <span className="stat-note">Your team</span>
          </div>
        </div>

        <section className="panel history-panel">
          <div className="panel-heading">
            <div>
              <h2>Performance History</h2>
              <p className="muted">Your monthly reviews and manager feedback.</p>
            </div>
            <span className="panel-icon">▤</span>
          </div>

          {employeeReviews.length === 0 ? (
            <div className="empty-large">
              <div className="empty-icon">▤</div>
              <h3>No performance reviews yet</h3>
              <p>Your monthly performance reviews will appear here once your manager submits them.</p>
            </div>
          ) : (
            <div className="timeline">
              {employeeReviews.map((review) => (
                <article className="timeline-card" key={review.id}>
                  <div className="timeline-dot" />
                  <div className="timeline-date">{review.month}</div>

                  <div className="score-cards">
                    {[
                      ["Output Quality", review.quality],
                      ["Attendance", review.attendance],
                      ["Teamwork", review.teamwork],
                    ].map(([name, score]) => (
                      <div className="mini-score" key={name}>
                        <span>{name}</span>
                        <strong>{score}/5</strong>
                      </div>
                    ))}
                  </div>

                  <div className="feedback-box">
                    <strong>Manager Feedback</strong>
                    <p>{review.comment}</p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
