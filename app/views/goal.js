/**
 * Goal detail view.
 *
 * Shows a list of tasks for the selected goal and allows adding new
 * tasks. Each task displays its status and due date. Users can
 * change a task’s status by clicking its status indicator. A long
 * press on a task opens a modal listing its dependencies. The view
 * depends on window.currentGoalId to know which goal to render.
 */
(function() {
  window.Views = window.Views || {};
  window.Views.goal = async function() {
    const app = document.getElementById('app');
    app.innerHTML = '';
    const goalId = window.currentGoalId;
    if (!goalId) {
      location.hash = '#home';
      return;
    }

    // Fetch tasks for this goal
    let tasks = await AppHelpers.fetchTasks(goalId);

    // Header with back button
    const header = UIKit.createElement('div', {
      style: 'display:flex;align-items:center;margin-bottom:1rem;'
    });
    const backBtn = UIKit.createButton('חזור', {
      onclick: () => {
        location.hash = '#home';
      }
    });
    header.appendChild(backBtn);
    const title = UIKit.createElement('h2', { style: 'margin-right:1rem;' }, ['משימות']);
    header.appendChild(title);
    app.appendChild(header);

    // Progress indicator: shows distribution of task statuses. Clicking
    // cycles through four states for the goal (not persisted yet).
    const progress = UIKit.createElement('div', { className: 'progress-indicator' });
    const statuses = [0, 1, 2, 3];
    let currentStatus = 0;
    function renderProgress() {
      progress.innerHTML = '';
      statuses.forEach((s) => {
        const step = UIKit.createElement('div', {
          className: 'step ' + (s <= currentStatus ? 'completed' : 'pending')
        });
        progress.appendChild(step);
      });
    }
    progress.onclick = () => {
      currentStatus = (currentStatus + 1) % statuses.length;
      renderProgress();
    };
    renderProgress();
    app.appendChild(progress);

    // List container
    const list = UIKit.createElement('ul', { className: 'task-list' });
    app.appendChild(list);

    // Floating button to add a new task
    const fab = UIKit.createElement('div', { className: 'fab' }, ['+']);
    fab.title = 'הוסף משימה חדשה';
    fab.onclick = () => {
      const content = UIKit.createElement('div', {});
      const header = UIKit.createElement('h3', {}, ['הוסף משימה']);
      const titleInput = UIKit.createElement('input', {
        type: 'text',
        placeholder: 'שם משימה',
        style: 'width:100%;padding:0.5rem;margin-bottom:0.5rem;'
      });
      const dateInput = UIKit.createElement('input', {
        type: 'datetime-local',
        style: 'width:100%;padding:0.5rem;margin-bottom:0.5rem;'
      });
      const saveBtn = UIKit.createButton('שמור', {
        onclick: () => {
          const titleVal = titleInput.value.trim();
          const due = dateInput.value;
          if (!titleVal || !due) {
            UIKit.showToast('נא למלא שם משימה ותאריך');
            return;
          }
          const newTask = {
            id: Date.now().toString(),
            title: titleVal,
            status: 0,
            dueDatetime: new Date(due).toISOString()
          };
          tasks.push(newTask);
          renderTasks();
          modal.remove();
          AppHelpers.scheduleTaskNotification(newTask);
          UIKit.showToast('המשימה נוספה');
        }
      });
      content.appendChild(header);
      content.appendChild(titleInput);
      content.appendChild(dateInput);
      content.appendChild(saveBtn);
      const modal = UIKit.showModal(content);
    };
    app.appendChild(fab);

    /**
     * Render the task list according to current tasks array.
     */
    function renderTasks() {
      list.innerHTML = '';
      tasks.forEach(task => {
        const li = UIKit.createElement('li', { className: 'task-item' });
        const statusIndicator = UIKit.createElement('div', { className: 'task-status status-' + task.status });
        statusIndicator.title = 'שנה סטטוס';
        statusIndicator.onclick = (e) => {
          // Cycle status from 0 to 3
          task.status = (task.status + 1) % 4;
          renderTasks();
        };
        const title = UIKit.createElement('span', { className: 'task-title' }, [task.title]);
        // Format date in local timezone
        const date = new Date(task.dueDatetime);
        const dateText = date.toLocaleString('he-IL', { timeZone: Config.TIMEZONE, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        const dueSpan = UIKit.createElement('span', { className: 'task-date' }, [dateText]);
        li.appendChild(statusIndicator);
        li.appendChild(title);
        li.appendChild(dueSpan);
        // Long press to show dependencies (mock)
        AppHelpers.attachLongPress(li, () => {
          const content = UIKit.createElement('div', {});
          const heading = UIKit.createElement('h3', {}, ['תלויות במשימה']);
          const info = UIKit.createElement('p', {}, ['אין תלויות להצגה']);
          content.appendChild(heading);
          content.appendChild(info);
          UIKit.showModal(content);
        });
        list.appendChild(li);
      });
    }

    renderTasks();
  };
})();