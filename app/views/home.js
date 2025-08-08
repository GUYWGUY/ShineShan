/**
 * Home view.
 *
 * Displays a grid of goal cards. Goals are fetched from the
 * backend (or mock data) using AppHelpers.fetchGoals. A floating
 * action button allows the user to add a new goal.
 */
(function() {
  window.Views = window.Views || {};
  window.Views.home = async function() {
    const app = document.getElementById('app');
    app.innerHTML = '';
    // Create container for grid
    const grid = UIKit.createElement('div', { className: 'goals-grid' });
    app.appendChild(grid);

    // Add floating add button
    const fab = UIKit.createElement('div', { className: 'fab' }, ['+']);
    fab.title = 'הוסף יעד חדש';
    fab.onclick = () => {
      // Show modal to create a new goal
      const content = UIKit.createElement('div', {});
      const header = UIKit.createElement('h3', {}, ['הוסף יעד']);
      const titleInput = UIKit.createElement('input', {
        type: 'text',
        placeholder: 'שם יעד',
        style: 'width:100%;padding:0.5rem;margin-bottom:0.5rem;'
      });
      const iconInput = UIKit.createElement('input', {
        type: 'text',
        placeholder: 'אימוג׳י או אייקון',
        style: 'width:100%;padding:0.5rem;margin-bottom:0.5rem;'
      });
      const addBtn = UIKit.createButton('שמור', {
        onclick: () => {
          const title = titleInput.value.trim();
          const icon = iconInput.value.trim() || '🎯';
          if (!title) {
            UIKit.showToast('שם היעד הוא שדה חובה');
            return;
          }
          // TODO: send to backend; for now push locally and rerender
          const newGoal = { id: Date.now().toString(), title, icon, status: 'חדש' };
          goals.push(newGoal);
          renderGoals();
          modal.remove();
          UIKit.showToast('היעד נוסף בהצלחה');
        }
      });
      content.appendChild(header);
      content.appendChild(titleInput);
      content.appendChild(iconInput);
      content.appendChild(addBtn);
      const modal = UIKit.showModal(content);
    };
    app.appendChild(fab);

    let goals = await AppHelpers.fetchGoals();

    /**
     * Render the goal cards grid based on current goals array.
     */
    function renderGoals() {
      grid.innerHTML = '';
      goals.forEach(goal => {
        const card = UIKit.createElement('div', { className: 'goal-card' });
        const iconEl = UIKit.createElement('div', { className: 'goal-card-icon' }, [goal.icon]);
        const content = UIKit.createElement('div', { className: 'goal-card-content' });
        const titleEl = UIKit.createElement('div', { className: 'goal-card-title' }, [goal.title]);
        const statusEl = UIKit.createElement('div', { className: 'goal-card-status' }, [goal.status]);
        content.appendChild(titleEl);
        content.appendChild(statusEl);
        card.appendChild(iconEl);
        card.appendChild(content);
        card.onclick = () => {
          window.currentGoalId = goal.id;
          location.hash = '#goal';
        };
        grid.appendChild(card);
      });
    }

    renderGoals();
  };
})();