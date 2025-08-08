/**
 * ShanShine backend implemented as a Google Apps Script Web App.
 *
 * This script exposes a simple REST‑like interface for managing goals
 * and tasks stored in CSV files in a dedicated Google Drive folder.
 * It validates incoming requests using Google Identity Services,
 * enforces CORS based on an allowed origin, and uses the Apps
 * Script LockService to prevent concurrent writes. If run as a
 * published web app with execution as the owner and access to
 * anyone, the frontend can call these endpoints via fetch().
 *
 * CSV schema definitions are documented in README.md and workbook.md.
 */

/**
 * Constants configuration for the backend.
 */
const CONFIG = {
  // Folder ID on Google Drive where CSV files are stored
  FOLDER_ID: '1SAPGUhW-w-nHSDW45kvfhbQ1BPA3jxkJ',
  // Allowed origin for CORS
  ALLOWED_ORIGIN: 'https://guywguy.github.io/ShineShan/',
  // CSV file names
  FILES: {
    users: 'users.csv',
    goals: 'goals.csv',
    tasks: 'tasks.csv',
    taskDependencies: 'task_dependencies.csv',
    progressLog: 'progress_log.csv',
    settings: 'settings.csv'
  }
};

/**
 * Entrypoint for GET requests. Handles routing based on the
 * `endpoint` query parameter. Supports CORS preflight and the
 * following endpoints:
 *   - health: returns status OK
 *   - goals: returns goals for the authenticated user
 *   - tasks: returns tasks for a given goal_id
 *   - reports: reserved for aggregated stats (not yet implemented)
 *
 * @param {GoogleAppsScript.Events.DoGet} e
 * @returns {GoogleAppsScript.Content.TextOutput}
 */
function doGet(e) {
  const headers = {
    'Access-Control-Allow-Origin': CONFIG.ALLOWED_ORIGIN,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization'
  };

  // Handle CORS preflight
  if (e && e.parameter && e.parameter.__cors) {
    return ContentService.createTextOutput('')
      .setMimeType(ContentService.MimeType.TEXT)
      .setHeaders(headers);
  }

  // Determine endpoint
  const endpoint = (e.parameter && e.parameter.endpoint) || 'health';
  try {
    let result;
    if (endpoint === 'health') {
      result = { status: 'ok', timestamp: new Date().toISOString() };
    } else if (endpoint === 'goals') {
      const user = authenticateUser(e);
      result = getGoalsForUser(user.userId);
    } else if (endpoint === 'tasks') {
      const user = authenticateUser(e);
      const goalId = e.parameter.goal_id;
      if (!goalId) throw new Error('Missing goal_id');
      result = getTasksForGoal(user.userId, goalId);
    } else if (endpoint === 'reports') {
      const user = authenticateUser(e);
      result = getAggregatedReport(user.userId);
    } else {
      throw new Error('Invalid endpoint');
    }
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON)
      .setHeaders(headers);
  } catch (err) {
    const error = { error: err.message || 'Server error' };
    return ContentService.createTextOutput(JSON.stringify(error))
      .setMimeType(ContentService.MimeType.JSON)
      .setHeaders(headers);
  }
}

/**
 * Entrypoint for POST requests. Accepts JSON payloads to create
 * goals, tasks, and update status. The `endpoint` parameter
 * determines the action. Supported actions:
 *   - addGoal: { title, icon }
 *   - addTask: { goalId, title, dueDatetime }
 *   - updateTask: { taskId, status }
 *
 * @param {GoogleAppsScript.Events.DoPost} e
 * @returns {GoogleAppsScript.Content.TextOutput}
 */
function doPost(e) {
  const headers = {
    'Access-Control-Allow-Origin': CONFIG.ALLOWED_ORIGIN,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization'
  };
  try {
    const user = authenticateUser(e);
    const endpoint = (e.parameter && e.parameter.endpoint) || '';
    const data = e.postData ? JSON.parse(e.postData.contents) : {};
    let result;
    if (endpoint === 'addGoal') {
      result = addGoal(user.userId, data.title, data.icon);
    } else if (endpoint === 'addTask') {
      result = addTask(user.userId, data.goalId, data.title, data.dueDatetime);
    } else if (endpoint === 'updateTask') {
      result = updateTaskStatus(user.userId, data.taskId, data.status);
    } else {
      throw new Error('Invalid endpoint');
    }
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON)
      .setHeaders(headers);
  } catch (err) {
    const error = { error: err.message || 'Server error' };
    return ContentService.createTextOutput(JSON.stringify(error))
      .setMimeType(ContentService.MimeType.JSON)
      .setHeaders(headers);
  }
}

/**
 * Authenticate the user using the "Authorization" header containing
 * a Google ID token. Decodes the token and verifies its
 * signature. If verification fails, throws an error. If the user
 * doesn’t exist in users.csv yet, adds them. Returns an object
 * with userId and email.
 *
 * @param {Object} e The event object containing headers
 */
function authenticateUser(e) {
  // Extract Authorization header: "Bearer <token>"
  const headers = e.requestHeaders || {};
  const authHeader = headers.Authorization || headers.authorization;
  if (!authHeader) throw new Error('Missing Authorization header');
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    throw new Error('Invalid Authorization header');
  }
  const idToken = parts[1];
  const tokenInfo = verifyIdToken(idToken);
  const email = tokenInfo.email;
  // Ensure user exists in users.csv
  const users = readCsv(CONFIG.FILES.users);
  let userId;
  for (let i = 1; i < users.length; i++) {
    if (users[i][1] === email) {
      userId = users[i][0];
      break;
    }
  }
  if (!userId) {
    // Register new user
    userId = Utilities.getUuid();
    const row = [userId, email, email.split('@')[0], new Date().toISOString()];
    writeCsvRow(CONFIG.FILES.users, row);
  }
  return { userId: userId, email: email };
}

/**
 * Verify a Google ID token by calling the OAuth2 tokeninfo
 * endpoint. Throws an error if the token is invalid or expired.
 * This function performs an HTTP request; caching could be
 * introduced later to improve performance.
 *
 * @param {string} idToken
 * @returns {Object} tokenInfo JSON
 */
function verifyIdToken(idToken) {
  const url = 'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken);
  const response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  const code = response.getResponseCode();
  if (code !== 200) {
    throw new Error('Invalid token');
  }
  const info = JSON.parse(response.getContentText());
  // Optionally verify audience/aud based on OAuth client id
  return info;
}

/**
 * Retrieve all goals for a specific user. Filters goals.csv by
 * user_id. Returns an array of objects with id, title, icon,
 * status (computed) and created_at.
 *
 * @param {string} userId
 */
function getGoalsForUser(userId) {
  const rows = readCsv(CONFIG.FILES.goals);
  const tasksRows = readCsv(CONFIG.FILES.tasks);
  const header = rows[0];
  const res = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (row[1] === userId && row[5] !== 'true') { // archived flag at index 5
      const goalId = row[0];
      // Determine status based on tasks: if all status=3 -> 'הושלם', if any status>0 -> 'בביצוע', else 'חדש'
      const goalTasks = tasksRows.filter(t => t[1] === goalId);
      let status = 'חדש';
      if (goalTasks.length > 0) {
        const statuses = goalTasks.map(t => parseInt(t[3], 10));
        if (statuses.every(s => s === 3)) status = 'הושלם';
        else if (statuses.some(s => s > 0)) status = 'בביצוע';
      }
      res.push({
        id: row[0],
        title: row[2],
        icon: row[3],
        createdAt: row[4],
        status: status
      });
    }
  }
  return res;
}

/**
 * Retrieve tasks for a specific goal belonging to the user.
 * Returns an array of objects with id, title, status (number),
 * dueDatetime, createdAt, orderIndex and dependencies.
 *
 * @param {string} userId
 * @param {string} goalId
 */
function getTasksForGoal(userId, goalId) {
  // Verify the goal belongs to the user
  const goals = readCsv(CONFIG.FILES.goals);
  const goalRow = goals.find(r => r[0] === goalId);
  if (!goalRow || goalRow[1] !== userId) throw new Error('Unauthorized');
  const tasks = readCsv(CONFIG.FILES.tasks);
  const dependencies = readCsv(CONFIG.FILES.taskDependencies);
  const result = [];
  for (let i = 1; i < tasks.length; i++) {
    const row = tasks[i];
    if (row[1] === goalId) {
      const taskId = row[0];
      const deps = dependencies.filter(d => d[0] === taskId).map(d => d[1]);
      result.push({
        id: taskId,
        title: row[2],
        status: parseInt(row[3], 10),
        dueDatetime: row[4],
        createdAt: row[5],
        orderIndex: row[6] || '',
        dependencies: deps
      });
    }
  }
  return result;
}

/**
 * Generate an aggregated report for a user. This is a placeholder
 * that returns totals of goals and tasks; additional charts can be
 * generated on the client side. Not currently used by the
 * frontend but kept for extension.
 *
 * @param {string} userId
 */
function getAggregatedReport(userId) {
  const goals = getGoalsForUser(userId);
  let taskCount = 0;
  goals.forEach(g => {
    const tasks = getTasksForGoal(userId, g.id);
    taskCount += tasks.length;
  });
  return { goals: goals.length, tasks: taskCount };
}

/**
 * Add a new goal for the user. Appends a row to goals.csv. Returns
 * the created goal object.
 *
 * @param {string} userId
 * @param {string} title
 * @param {string} icon
 */
function addGoal(userId, title, icon) {
  if (!title) throw new Error('Missing title');
  const id = Utilities.getUuid();
  const now = new Date().toISOString();
  const row = [id, userId, title, icon || '', now, 'false'];
  writeCsvRow(CONFIG.FILES.goals, row);
  return { id: id, title: title, icon: icon || '', createdAt: now };
}

/**
 * Add a task to a goal belonging to the user. Appends a row to
 * tasks.csv. Returns the created task object.
 *
 * @param {string} userId
 * @param {string} goalId
 * @param {string} title
 * @param {string} dueDatetime ISO string
 */
function addTask(userId, goalId, title, dueDatetime) {
  if (!goalId || !title || !dueDatetime) throw new Error('Missing fields');
  // Verify goal belongs to user
  const goalRow = readCsv(CONFIG.FILES.goals).find(r => r[0] === goalId);
  if (!goalRow || goalRow[1] !== userId) throw new Error('Unauthorized');
  const id = Utilities.getUuid();
  const now = new Date().toISOString();
  const row = [id, goalId, title, '0', dueDatetime, now, ''];
  writeCsvRow(CONFIG.FILES.tasks, row);
  return { id: id, title: title, status: 0, dueDatetime: dueDatetime, createdAt: now };
}

/**
 * Update the status of an existing task. Writes to tasks.csv and
 * records the change in progress_log.csv. Returns the updated
 * task object.
 *
 * @param {string} userId
 * @param {string} taskId
 * @param {number} status
 */
function updateTaskStatus(userId, taskId, status) {
  const tasks = readCsv(CONFIG.FILES.tasks);
  const header = tasks[0];
  let rowIdx = -1;
  for (let i = 1; i < tasks.length; i++) {
    if (tasks[i][0] === taskId) {
      rowIdx = i;
      break;
    }
  }
  if (rowIdx < 0) throw new Error('Task not found');
  const row = tasks[rowIdx];
  // Verify the task belongs to the user via goal owner
  const goalId = row[1];
  const goalRow = readCsv(CONFIG.FILES.goals).find(r => r[0] === goalId);
  if (!goalRow || goalRow[1] !== userId) throw new Error('Unauthorized');
  const oldStatus = parseInt(row[3], 10);
  row[3] = status.toString();
  // Write back entire tasks CSV
  writeCsvFile(CONFIG.FILES.tasks, tasks);
  // Log progress
  const logRow = [Utilities.getUuid(), taskId, oldStatus.toString(), status.toString(), new Date().toISOString(), 'api'];
  writeCsvRow(CONFIG.FILES.progressLog, logRow);
  return { id: taskId, status: status };
}

/**
 * Read a CSV file from the configured folder. If the file does
 * not exist, a new file is created with only the header row (for
 * known file names). Returns an array of rows, each row is an
 * array of strings. The first row is the header.
 *
 * @param {string} fileName
 */
function readCsv(fileName) {
  const folder = DriveApp.getFolderById(CONFIG.FOLDER_ID);
  const files = folder.getFilesByName(fileName);
  let file;
  if (files.hasNext()) {
    file = files.next();
  } else {
    // Create file with header based on file name
    const headers = getHeaderForCsv(fileName);
    file = folder.createFile(fileName, headers.join(',') + '\n');
  }
  const content = file.getBlob().getDataAsString('UTF-8');
  const rows = Utilities.parseCsv(content);
  return rows;
}

/**
 * Append a single row to a CSV file. Uses LockService to prevent
 * concurrent writes. If the file doesn’t exist it is created.
 *
 * @param {string} fileName
 * @param {Array<string>} row
 */
function writeCsvRow(fileName, row) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);
  try {
    const folder = DriveApp.getFolderById(CONFIG.FOLDER_ID);
    let file = folder.getFilesByName(fileName).hasNext()
      ? folder.getFilesByName(fileName).next()
      : folder.createFile(fileName, '');
    const content = file.getBlob().getDataAsString('UTF-8');
    const needsHeader = content.trim() === '';
    let csv = needsHeader ? getHeaderForCsv(fileName).join(',') + '\n' : content;
    csv += row.map(val => escapeCsv(val)).join(',') + '\n';
    file.setContent(csv);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Write the entire CSV file (overwrites existing). Useful for
 * updates. Uses LockService for concurrency.
 *
 * @param {string} fileName
 * @param {Array<Array<string>>} rows
 */
function writeCsvFile(fileName, rows) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);
  try {
    const folder = DriveApp.getFolderById(CONFIG.FOLDER_ID);
    let file = folder.getFilesByName(fileName).hasNext()
      ? folder.getFilesByName(fileName).next()
      : folder.createFile(fileName, '');
    const csv = rows.map(r => r.map(val => escapeCsv(val)).join(',')).join('\n') + '\n';
    file.setContent(csv);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Escape special CSV characters by wrapping in quotes when necessary.
 * Handles commas and quotes inside values.
 *
 * @param {string} val
 */
function escapeCsv(val) {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (str.indexOf(',') >= 0 || str.indexOf('"') >= 0 || str.indexOf('\n') >= 0) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

/**
 * Return header definitions for known CSV files. If an unknown
 * filename is requested, returns an empty header row.
 *
 * @param {string} fileName
 */
function getHeaderForCsv(fileName) {
  switch (fileName) {
    case CONFIG.FILES.users:
      return ['user_id','email','display_name','created_at'];
    case CONFIG.FILES.goals:
      return ['goal_id','user_id','title','icon_name','created_at','archived'];
    case CONFIG.FILES.tasks:
      return ['task_id','goal_id','title','status_step','due_datetime','created_at','order_index'];
    case CONFIG.FILES.taskDependencies:
      return ['task_id','depends_on_task_id'];
    case CONFIG.FILES.progressLog:
      return ['log_id','task_id','old_status_step','new_status_step','changed_at','source'];
    case CONFIG.FILES.settings:
      return ['user_id','theme','notifications'];
    default:
      return [];
  }
}
