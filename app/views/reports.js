/**
 * Reports view.
 *
 * Generates visual reports including a Gantt chart, status
 * distribution pie chart, deadline distribution bar chart, completion
 * trend line chart and a simple weekly heatmap. Data is compiled
 * from all goals and tasks using the helper functions. Charts are
 * rendered using the Frappe Gantt and Chart.js libraries loaded
 * externally in index.html.
 */
(function() {
  window.Views = window.Views || {};
  window.Views.reports = async function() {
    const app = document.getElementById('app');
    app.innerHTML = '';
    const container = UIKit.createElement('div', { className: 'reports-container' });
    app.appendChild(container);

    // Fetch all goals and their tasks
    const goals = await AppHelpers.fetchGoals();
    let allTasks = [];
    for (const goal of goals) {
      const tasks = await AppHelpers.fetchTasks(goal.id);
      tasks.forEach(task => {
        allTasks.push(Object.assign({}, task, { goalTitle: goal.title }));
      });
    }

    // Gantt chart data
    const ganttTasks = allTasks.map(task => {
      const start = new Date(task.dueDatetime);
      // Use a default duration of 1 day for demonstration
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
      return {
        id: task.id,
        name: task.title,
        start: start.toISOString().split('T')[0],
        end: end.toISOString().split('T')[0],
        progress: task.status * 33,
        custom_class: 'status-' + task.status
      };
    });

    // Container for the Gantt chart
    const ganttDiv = UIKit.createElement('div', { id: 'gantt', style: 'margin-bottom:2rem;' });
    container.appendChild(ganttDiv);
    // Create Gantt chart after a slight delay to ensure library is loaded
    setTimeout(() => {
      if (typeof Gantt !== 'undefined') {
        new Gantt('#gantt', ganttTasks, {
          view_mode: 'Day',
          language: 'en',
          custom_popup_html: null
        });
      }
    }, 100);

    // Status distribution chart
    const statusCounts = [0, 0, 0, 0];
    allTasks.forEach(t => {
      statusCounts[t.status] = (statusCounts[t.status] || 0) + 1;
    });
    const statusCanvas = UIKit.createElement('canvas', { id: 'statusChart' });
    container.appendChild(statusCanvas);

    // Deadline distribution chart
    const deadlineBuckets = { 'איחור': 0, '0‑2 ימים': 0, '3‑7 ימים': 0, '7+ ימים': 0 };
    const now = new Date();
    allTasks.forEach(t => {
      const due = new Date(t.dueDatetime);
      const diffDays = Math.floor((due - now) / (24 * 60 * 60 * 1000));
      if (diffDays < 0) deadlineBuckets['איחור']++;
      else if (diffDays <= 2) deadlineBuckets['0‑2 ימים']++;
      else if (diffDays <= 7) deadlineBuckets['3‑7 ימים']++;
      else deadlineBuckets['7+ ימים']++;
    });
    const deadlineCanvas = UIKit.createElement('canvas', { id: 'deadlineChart' });
    container.appendChild(deadlineCanvas);

    // Completion trend line chart
    // For demonstration, count completed tasks per week for past 8 weeks
    const trendLabels = [];
    const trendData = [];
    const weeks = 8;
    for (let i = weeks - 1; i >= 0; i--) {
      const startOfWeek = new Date(now);
      startOfWeek.setDate(startOfWeek.getDate() - (startOfWeek.getDay() + 7 * i));
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      trendLabels.push(`${startOfWeek.getDate()}/${startOfWeek.getMonth() + 1}`);
      const count = allTasks.filter(t => t.status === 3 && new Date(t.dueDatetime) <= endOfWeek).length;
      trendData.push(count);
    }
    const trendCanvas = UIKit.createElement('canvas', { id: 'trendChart' });
    container.appendChild(trendCanvas);

    // Weekly heatmap (simple 7x4 grid). Values are number of tasks per day.
    const heatmapContainer = UIKit.createElement('div', { className: 'heatmap', style: 'margin-top:1rem;' });
    container.appendChild(heatmapContainer);
    const heatValues = [];
    for (let w = 0; w < 4; w++) {
      for (let d = 0; d < 7; d++) {
        // Count tasks due on this day offset from now
        const date = new Date(now);
        date.setDate(now.getDate() - (w * 7 + d));
        const count = allTasks.filter(t => {
          const due = new Date(t.dueDatetime);
          return due.toDateString() === date.toDateString();
        }).length;
        heatValues.push(count);
      }
    }
    heatValues.forEach(val => {
      const cell = UIKit.createElement('div', {});
      // Map value to a colour intensity between 0 (no tasks) and 3 (many tasks)
      const intensity = Math.min(val, 3);
      const colors = ['#F0F9FF', '#C7EAFB', '#98D4F5', '#7CC8FF'];
      cell.style.backgroundColor = colors[intensity];
      heatmapContainer.appendChild(cell);
    });

    // After DOM elements are inserted, instantiate the charts
    setTimeout(() => {
      if (typeof Chart !== 'undefined') {
        // Status pie chart
        new Chart(document.getElementById('statusChart'), {
          type: 'pie',
          data: {
            labels: ['סטטוס 0', 'סטטוס 1', 'סטטוס 2', 'סטטוס 3'],
            datasets: [{
              data: statusCounts,
              backgroundColor: ['var(--color-danger)', 'var(--color-warning)', 'var(--color-accent)', 'var(--color-success)'],
            }]
          },
          options: {
            responsive: true,
            plugins: {
              legend: { position: 'right' },
              title: { display: true, text: 'התפלגות סטטוסים' }
            }
          }
        });
        // Deadline bar chart
        new Chart(document.getElementById('deadlineChart'), {
          type: 'bar',
          data: {
            labels: Object.keys(deadlineBuckets),
            datasets: [{
              label: 'מספר משימות',
              data: Object.values(deadlineBuckets),
              backgroundColor: ['var(--color-danger)', 'var(--color-warning)', 'var(--color-accent)', 'var(--color-success)']
            }]
          },
          options: {
            responsive: true,
            plugins: {
              legend: { display: false },
              title: { display: true, text: 'התפלגות מועדי סיום' }
            },
            scales: {
              y: { beginAtZero: true }
            }
          }
        });
        // Completion trend line chart
        new Chart(document.getElementById('trendChart'), {
          type: 'line',
          data: {
            labels: trendLabels,
            datasets: [{
              label: 'משימות שהושלמו',
              data: trendData,
              borderColor: 'var(--color-primary)',
              backgroundColor: 'rgba(124,200,255,0.3)',
              fill: true
            }]
          },
          options: {
            responsive: true,
            plugins: {
              legend: { display: false },
              title: { display: true, text: 'מגמת השלמת משימות' }
            },
            scales: {
              y: { beginAtZero: true },
              x: { ticks: { maxRotation: 0 } }
            }
          }
        });
      }
    }, 200);
  };
})();