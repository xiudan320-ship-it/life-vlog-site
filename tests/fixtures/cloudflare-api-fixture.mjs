const WORKER_URL = "https://life-vlog-r2-upload.xiudan320-life.workers.dev";
const FIXTURE_IMAGE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'%3E%3Crect width='8' height='8' fill='%23d9c2a3'/%3E%3C/svg%3E";
const FIXTURE_MEDIA_URL = "/__fixture-media";
const FIXTURE_VIDEO_URL = `${FIXTURE_MEDIA_URL}/fixture-camera-talent.mp4`;
const FIXTURE_LONG_VIDEO_URL = `${FIXTURE_MEDIA_URL}/fixture-long-video.mp4`;
const FIXTURE_VIDEO_NOTE = `<!--life-vlog-media:${encodeURIComponent(JSON.stringify([{
  type: "video",
  image_url: FIXTURE_IMAGE,
  thumbnail_url: FIXTURE_IMAGE,
  poster_url: FIXTURE_IMAGE,
  video_url: FIXTURE_VIDEO_URL,
  video_type: "video/mp4",
}]))}-->`;

const tableSeeds = {
  photos: [
    {
      id: "fixture-photo",
      user_id: "fixture-user",
      category: "日常",
      title: "Fixture diary",
      note: "只读发布回归数据",
      image_url: FIXTURE_IMAGE,
      thumbnail_url: FIXTURE_IMAGE,
      type: "live",
      motion_url: `${FIXTURE_MEDIA_URL}/fixture-live.mov`,
      created_at: "2030-01-01T00:00:00.000Z",
      taken_at: "2030-01-01T00:00:00.000Z",
      is_public: true,
    },
    {
      id: "fixture-offscreen-photo",
      user_id: "fixture-user",
      category: "旅行",
      title: "Fixture offscreen diary",
      note: "用于验证近视口激活边界",
      image_url: FIXTURE_IMAGE,
      thumbnail_url: FIXTURE_IMAGE,
      type: "live",
      motion_url: `${FIXTURE_MEDIA_URL}/fixture-offscreen.mov`,
      created_at: "2029-01-01T00:00:00.000Z",
      taken_at: "2029-01-01T00:00:00.000Z",
      is_public: true,
    },
    {
      id: "fixture-admin-photo",
      user_id: "fixture-other-user",
      category: "城市",
      title: "Fixture admin diary",
      note: "用于验证分类选择器上下文",
      image_url: FIXTURE_IMAGE,
      thumbnail_url: FIXTURE_IMAGE,
      type: "image",
      created_at: "2028-06-01T00:00:00.000Z",
      taken_at: "2028-06-01T00:00:00.000Z",
      is_public: true,
    },
    {
      id: "fixture-camera-talent-video",
      user_id: "fixture-user",
      category: "日常",
      title: "摄影小天才",
      note: FIXTURE_VIDEO_NOTE,
      image_url: FIXTURE_IMAGE,
      thumbnail_url: FIXTURE_IMAGE,
      type: "video",
      video_url: FIXTURE_VIDEO_URL,
      video_type: "video/mp4",
      poster_url: FIXTURE_IMAGE,
      created_at: "2029-06-01T00:00:00.000Z",
      taken_at: "2029-06-01T00:00:00.000Z",
      is_public: true,
    },
    {
      id: "fixture-long-video",
      user_id: "fixture-user",
      category: "日常",
      title: "Fixture long video",
      note: `<!--life-vlog-media:${encodeURIComponent(JSON.stringify([{
        type: "video",
        image_url: FIXTURE_IMAGE,
        thumbnail_url: FIXTURE_IMAGE,
        poster_url: FIXTURE_IMAGE,
        video_url: FIXTURE_LONG_VIDEO_URL,
        video_type: "video/mp4",
      }]))}-->`,
      image_url: FIXTURE_IMAGE,
      thumbnail_url: FIXTURE_IMAGE,
      type: "video",
      video_url: FIXTURE_LONG_VIDEO_URL,
      video_type: "video/mp4",
      poster_url: FIXTURE_IMAGE,
      created_at: "2029-05-01T00:00:00.000Z",
      taken_at: "2029-05-01T00:00:00.000Z",
      is_public: true,
    },
    {
      id: "fixture-far-photo",
      user_id: "fixture-user",
      category: "城市",
      title: "Fixture far diary",
      note: "用于验证未近视口不加载",
      image_url: FIXTURE_IMAGE,
      thumbnail_url: FIXTURE_IMAGE,
      type: "live",
      motion_url: `${FIXTURE_MEDIA_URL}/fixture-far.mov`,
      created_at: "2028-01-01T00:00:00.000Z",
      taken_at: "2028-01-01T00:00:00.000Z",
      is_public: true,
    },
    {
      id: "fixture-remote-photo",
      user_id: "fixture-user",
      category: "食物",
      title: "Fixture remote diary",
      note: "用于验证更远处媒体不提前激活",
      image_url: FIXTURE_IMAGE,
      thumbnail_url: FIXTURE_IMAGE,
      type: "live",
      motion_url: `${FIXTURE_MEDIA_URL}/fixture-remote.mov`,
      created_at: "2027-01-01T00:00:00.000Z",
      taken_at: "2027-01-01T00:00:00.000Z",
      is_public: true,
    },
    {
      id: "fixture-deep-photo",
      user_id: "fixture-user",
      category: "日常",
      title: "Fixture deep diary",
      note: "用于验证深处媒体不提前激活",
      image_url: FIXTURE_IMAGE,
      thumbnail_url: FIXTURE_IMAGE,
      type: "live",
      motion_url: `${FIXTURE_MEDIA_URL}/fixture-deep.mov`,
      created_at: "2026-01-01T00:00:00.000Z",
      taken_at: "2026-01-01T00:00:00.000Z",
      is_public: true,
    },
    {
      id: "fixture-last-photo",
      user_id: "fixture-user",
      category: "旅行",
      title: "Fixture last diary",
      note: "用于验证列表末端媒体不提前激活",
      image_url: FIXTURE_IMAGE,
      thumbnail_url: FIXTURE_IMAGE,
      type: "live",
      motion_url: `${FIXTURE_MEDIA_URL}/fixture-last.mov`,
      created_at: "2025-01-01T00:00:00.000Z",
      taken_at: "2025-01-01T00:00:00.000Z",
      is_public: true,
    },
  ],
  recipes: [{ id: "fixture-recipe", user_id: "fixture-user", name: "Fixture recipe", ingredients: [], steps: [], created_at: "2030-01-01T00:00:00.000Z" }],
  wishes: [{ id: "fixture-wish", user_id: "fixture-user", title: "Fixture wish", is_done: false, sort_order: 0, created_at: "2030-01-01T00:00:00.000Z" }],
  shopping_items: [{ id: "fixture-shopping", user_id: "fixture-user", name: "Fixture shopping", is_completed: false, created_at: "2030-01-01T00:00:00.000Z" }],
  weekend_plans: [{ id: "fixture-weekend", user_id: "fixture-user", title: "Fixture weekend", plan_date: "2030-01-06", done: false, images: [], created_at: "2030-01-01T00:00:00.000Z" }],
  secret_items: [],
  secret_folders: [],
  library_documents: [],
  photo_favorites: [],
  photo_comments: [{
    id: "fixture-comment",
    photo_id: "fixture-photo",
    user_id: "fixture-user",
    body: "Fixture comment",
    parent_id: null,
    created_at: "2030-01-02T00:00:00.000Z",
  }],
  notifications: [],
  gratitude_notes: [],
  anniversaries: [],
  wardrobe_items: [],
  wardrobe_locations: [],
  user_profiles: [{ user_id: "fixture-user", username: "fixture-user", experience_total: 0, recharge_total: 0 }],
  family_members: [],
  families: [],
  family_invitations: [],
  mood_diaries: [],
};

function cloneSeed({
  seedSecretPhoto = false,
  seedMoodFamily = false,
  moodDiaries = [],
  photoComments = null,
  photos = null,
  notifications = tableSeeds.notifications,
} = {}) {
  const tables = new Map(Object.entries(tableSeeds).map(([table, rows]) => [table, rows.map((row) => ({ ...row }))]));
  tables.set("notifications", notifications.map((row) => ({ ...row })));
  if (seedSecretPhoto) {
    tables.set("secret_folders", [{
      id: "fixture-secret-folder",
      user_id: "fixture-user",
      name: "Fixture secret album",
      sort_order: 0,
      created_at: "2030-01-01T00:00:00.000Z",
      updated_at: "2030-01-01T00:00:00.000Z",
    }]);
    tables.set("secret_items", [{
      id: "fixture-secret-item",
      user_id: "fixture-user",
      folder_id: "fixture-secret-folder",
      title: "Fixture secret photo",
      category: "宠物",
      images: [{ image_url: FIXTURE_IMAGE, thumbnail_url: FIXTURE_IMAGE, tags: ["宠物"] }],
      created_at: "2030-01-01T00:00:00.000Z",
      updated_at: "2030-01-01T00:00:00.000Z",
    }]);
  }
  if (seedMoodFamily) {
    tables.set("family_members", [
      {
        family_id: "fixture-family",
        family_name: "咻蛋之家",
        family_tagline: "只读验收家庭",
        user_id: "fixture-user",
        username: "小秀",
        role: "owner",
        joined_at: "2026-01-01T00:00:00.000Z",
      },
      {
        family_id: "fixture-family",
        family_name: "咻蛋之家",
        family_tagline: "只读验收家庭",
        user_id: "fixture-partner",
        username: "小咻",
        role: "member",
        joined_at: "2026-02-01T00:00:00.000Z",
      },
      {
        family_id: "fixture-family",
        family_name: "咻蛋之家",
        family_tagline: "只读验收家庭",
        user_id: "fixture-third",
        username: "第三位",
        role: "member",
        joined_at: "2026-03-01T00:00:00.000Z",
      },
    ]);
  }
  if (Array.isArray(moodDiaries)) {
    tables.set("mood_diaries", moodDiaries.map((row) => ({ ...row })));
  }
  if (Array.isArray(photoComments)) {
    tables.set("photo_comments", photoComments.map((row) => ({ ...row })));
  }
  if (Array.isArray(photos)) {
    tables.set("photos", photos.map((row) => ({ ...row })));
  }
  return tables;
}

function jsonResponse(request, body, status = 200) {
  const origin = request.headers().origin || "http://127.0.0.1";
  return {
    status,
    headers: {
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "Authorization, Content-Type",
      "access-control-max-age": "86400",
      Vary: "Origin",
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
    body: JSON.stringify(body),
  };
}

function tableName(url) {
  return decodeURIComponent(url.pathname.replace("/api/table/", ""));
}

function rowsFor(table, tables) {
  return tables.get(table) || [];
}

function applyFilters(rows, url) {
  const raw = url.searchParams.get("filters");
  if (!raw) return rows;
  let filters = [];
  try { filters = JSON.parse(raw); } catch { return []; }
  return rows.filter((row) => filters.every(({ op, column, value }) => {
    if (op === "neq") return row[column] !== value;
    if (op === "gte") return row[column] >= value;
    if (op === "lt") return row[column] < value;
    return row[column] === value;
  }));
}

export function createCloudflareApiFixture({
  scenario = "ok",
  delayMs = 0,
  seedSecretPhoto = false,
  seedMoodFamily = false,
  seedBackups = [],
  seedTrashItems = [],
  moodDiaries = [],
  photoComments = null,
  photos = null,
  authUsers = [],
  notifications = [],
  notificationDelayMs = 0,
  notificationFailureCount = 0,
  notificationFailureMode = "server",
} = {}) {
  const tables = cloneSeed({ seedSecretPhoto, seedMoodFamily, moodDiaries, photoComments, photos, notifications });
  const requests = [];
  const writes = [];
  const rpcCalls = [];
  const uploads = [];
  const backups = seedBackups.map((backup) => ({ ...backup }));
  const trashItems = seedTrashItems.map((item) => ({ ...item }));
  let generatedRowId = 0;
  let commentCreatedAt = Date.UTC(2030, 0, 3);
  let remainingNotificationFailures = Math.max(0, Number(notificationFailureCount) || 0);
  let fixtureSessionActive = true;
  const fixtureUsers = [
    { username: "fixture-user", id: "fixture-user", email: "fixture-user@life-vlog.local", token: "fixture-token", displayName: "Fixture User" },
    ...authUsers,
  ];
  let activeFixtureUser = fixtureUsers[0];

  async function handle(route) {
    const request = route.request();
    const url = new URL(request.url());
    const requestRecord = { method: request.method(), path: url.pathname, search: url.search };
    requests.push(requestRecord);
    const isNotificationRpc = url.pathname === "/api/rpc/get_my_notifications";
    const requestDelayMs = isNotificationRpc ? notificationDelayMs || delayMs : delayMs;
    if (requestDelayMs || scenario === "slow-api") await new Promise((resolve) => setTimeout(resolve, requestDelayMs || 2500));
    if (scenario === "timeout") {
      await route.abort("timedout");
      return;
    }
    if (url.pathname.endsWith(".mp4")) {
      if (scenario === "video-error") {
        await route.fulfill(jsonResponse(request, { error: "fixture video unavailable" }, 503));
        return;
      }
      await route.fulfill({
        status: 200,
        headers: { "content-type": "video/mp4", "cache-control": "no-store" },
        body: Buffer.from([0]),
      });
      return;
    }
    if (url.pathname.endsWith(".mov")) {
      await route.fulfill({
        status: 200,
        headers: { "content-type": "video/quicktime", "cache-control": "no-store" },
        body: Buffer.from([0]),
      });
      return;
    }
    if (scenario === "api-500") {
      await route.fulfill(jsonResponse(request, { error: "fixture server error" }, 500));
      return;
    }
    if (isNotificationRpc && request.method() !== "OPTIONS" && remainingNotificationFailures > 0) {
      remainingNotificationFailures -= 1;
      if (notificationFailureMode === "offline") {
        await route.abort("internetdisconnected");
      } else {
        await route.fulfill(jsonResponse(request, { error: "fixture notification failure" }, 503));
      }
      return;
    }
    if (scenario === "weekend-upsert-500" && request.method() === "POST" && url.pathname === "/api/table/weekend_plans") {
      await route.fulfill(jsonResponse(request, { error: "fixture weekend save failed" }, 500));
      return;
    }
    if (request.method() === "OPTIONS") {
      await route.fulfill(jsonResponse(request, {}, 204));
      return;
    }
    if (scenario === "authenticated-401" && request.headers().authorization) {
      await route.fulfill(jsonResponse(request, { error: "Unauthorized." }, 401));
      return;
    }
    if (url.pathname === "/health" || url.pathname === "/api/d1/status") {
      await route.fulfill(jsonResponse(request, { ok: true, d1: true }));
      return;
    }
    if (url.pathname === "/api/auth/login") {
      const loginPayload = request.postDataJSON() || {};
      activeFixtureUser = fixtureUsers.find(({ username }) => username === loginPayload.username) || fixtureUsers[0];
      fixtureSessionActive = true;
      await route.fulfill(jsonResponse(request, {
        token: activeFixtureUser.token,
        expires_at: new Date(Date.now() + 3600000).toISOString(),
        user: { id: activeFixtureUser.id, username: activeFixtureUser.username, email: activeFixtureUser.email },
        profile: { username: activeFixtureUser.displayName || activeFixtureUser.username },
      }));
      return;
    }
    if (url.pathname === "/api/auth/logout") {
      if (request.headers().authorization === `Bearer ${activeFixtureUser.token}`) fixtureSessionActive = false;
      await route.fulfill(jsonResponse(request, { data: true }));
      return;
    }
    if (url.pathname === "/api/auth/me") {
      if (!fixtureSessionActive) {
        await route.fulfill(jsonResponse(request, { error: "Unauthorized." }, 401));
        return;
      }
      await route.fulfill(jsonResponse(request, { data: { id: activeFixtureUser.id, username: activeFixtureUser.username, email: activeFixtureUser.email } }));
      return;
    }
    if (url.pathname === "/api/push/config") {
      await route.fulfill(jsonResponse(request, { data: { publicKey: "" } }));
      return;
    }
    if (url.pathname === "/api/backups" && request.method() === "GET") {
      await route.fulfill(jsonResponse(request, { data: backups }));
      return;
    }
    if (url.pathname === "/api/backups/run" && request.method() === "POST") {
      const backup = {
        key: `d1-fixture-${String(backups.length + 1).padStart(2, "0")}.backup`,
        size: 1024,
        uploaded: "2030-01-01T00:00:00.000Z",
      };
      backups.unshift(backup);
      writes.push({ path: url.pathname, action: "create" });
      await route.fulfill(jsonResponse(request, { data: backup }));
      return;
    }
    if (url.pathname.startsWith("/api/backups/") && request.method() === "GET") {
      await route.fulfill({
        status: 200,
        headers: {
          "access-control-allow-origin": request.headers().origin || "http://127.0.0.1",
          "content-type": "application/json; charset=utf-8",
          "content-disposition": "attachment; filename=fixture-backup.json",
          "cache-control": "no-store",
        },
        body: JSON.stringify({ fixture: true, key: decodeURIComponent(url.pathname.slice("/api/backups/".length)) }),
      });
      return;
    }
    if (url.pathname === "/upload" && request.method() === "POST") {
      uploads.push({ method: request.method(), path: url.pathname });
      await route.fulfill(jsonResponse(request, {
        key: `fixture-user/photos/fixture-upload-${uploads.length}.jpg`,
        url: `https://pub-47959f26cde042c3b37bc0f8f3f441ce.r2.dev/fixture-user/photos/fixture-upload-${uploads.length}.jpg`,
        size: request.postDataBuffer()?.length || 0,
        contentType: "image/jpeg",
      }));
      return;
    }
    if (url.pathname.startsWith("/api/table/")) {
      const table = tableName(url);
      if (request.method() === "GET") {
        const responseRows = applyFilters(rowsFor(table, tables), url);
        requestRecord.responseRows = responseRows.length;
        await route.fulfill(jsonResponse(request, { data: responseRows }));
        return;
      }
      const payload = request.postDataJSON() || {};
      writes.push({ path: url.pathname, action: payload.action || "unknown" });
      const rows = rowsFor(table, tables);
      const values = Array.isArray(payload.values) ? payload.values : [payload.values];
      const normalizedValues = values.filter(Boolean).map((value) => ({
        ...value,
        ...(value.id ? {} : { id: `fixture-${table}-${++generatedRowId}` }),
        ...(table === "photo_comments" && payload.action === "insert" && !value.created_at
          ? { created_at: new Date(commentCreatedAt++).toISOString() }
          : {}),
      }));
      let responseData = normalizedValues;
      if (payload.action === "delete") {
        const filters = payload.filters || [];
        const kept = rows.filter((row) => !filters.every(({ op, column, value }) => op !== "neq" && row[column] === value));
        tables.set(table, kept);
      } else if (payload.action === "insert" || payload.action === "upsert") {
        for (const value of normalizedValues) {
          const index = rows.findIndex((row) => row.id && row.id === value.id);
          if (index >= 0) rows[index] = { ...rows[index], ...value };
          else rows.push({ ...value });
        }
      } else if (payload.action === "update") {
        responseData = [];
        for (const row of rows) {
          if ((payload.filters || []).every(({ column, value }) => row[column] === value)) {
            Object.assign(row, payload.values || {});
            responseData.push({ ...row });
          }
        }
      }
      await route.fulfill(jsonResponse(request, { data: responseData }));
      return;
    }
    if (url.pathname.startsWith("/api/rpc/")) {
      const name = decodeURIComponent(url.pathname.replace("/api/rpc/", ""));
      const payload = request.postDataJSON() || {};
      rpcCalls.push({ name, payload });
      if (name === "admin_update_photo_category") {
        const photo = rowsFor("photos", tables).find((row) => row.id === payload.p_photo_id);
        if (photo) photo.category = payload.p_category;
        writes.push({ path: url.pathname, action: name });
        await route.fulfill(jsonResponse(request, { data: photo ? { id: photo.id, category: photo.category } : null }));
        return;
      }
      if (name === "admin_delete_photo") {
        const photoId = String(payload.p_photo_id || payload.photo_id || "");
        const photos = rowsFor("photos", tables);
        const index = photos.findIndex((row) => row.id === photoId);
        const removed = index >= 0 ? photos.splice(index, 1)[0] : null;
        if (removed) {
          const comments = rowsFor("photo_comments", tables).filter((row) => row.photo_id !== photoId);
          tables.set("photo_comments", comments);
        }
        writes.push({ path: url.pathname, action: name });
        await route.fulfill(jsonResponse(request, { data: removed ? [removed] : [] }));
        return;
      }
      if (name === "move_family_item_to_trash") {
        const itemType = payload.p_item_type;
        const table = { photo: "photos", secret: "secret_items", wish: "wishes", recipe: "recipes", weekend: "weekend_plans", anniversary: "anniversaries", gratitude: "gratitude_notes" }[itemType];
        const rows = table ? rowsFor(table, tables) : [];
        const index = rows.findIndex((row) => row.id === payload.p_item_id);
        if (index < 0) {
          await route.fulfill(jsonResponse(request, { error: "Item not found or not writable." }, 404));
          return;
        }
        const [row] = rows.splice(index, 1);
        const trashId = `fixture-trash-${++generatedRowId}`;
        const deletedAt = "2030-01-03T00:00:00.000Z";
        trashItems.push({ id: trashId, user_id: "fixture-user", item_type: itemType, item_id: row.id, label: row.title || row.name || row.body, payload: { ...row }, deleted_at: deletedAt, expires_at: "2030-02-02T00:00:00.000Z" });
        writes.push({ path: url.pathname, action: name });
        await route.fulfill(jsonResponse(request, { data: { id: row.id, trash_id: trashId, deleted_at: deletedAt } }));
        return;
      }
      if (name === "list_trash_items") {
        await route.fulfill(jsonResponse(request, { data: trashItems }));
        return;
      }
      if (name === "restore_trash_item" || name === "permanently_delete_trash_item") {
        const trashId = String(payload.p_trash_id || "");
        const index = trashItems.findIndex((item) => String(item.id) === trashId);
        const [removed] = index >= 0 ? trashItems.splice(index, 1) : [];
        if (removed && name === "restore_trash_item" && removed.payload && removed.item_type) {
          const tableForType = {
            photo: "photos",
            secret: "secret_items",
            recipe: "recipes",
            wish: "wishes",
            weekend: "weekend_plans",
            anniversary: "anniversaries",
            gratitude: "gratitude_notes",
          }[removed.item_type];
          if (tableForType) {
            const rows = rowsFor(tableForType, tables);
            if (!rows.some((row) => row.id === removed.payload.id)) rows.push({ ...removed.payload });
          }
        }
        await route.fulfill(jsonResponse(request, { data: removed ? [removed] : [] }));
        return;
      }
      if (name === "add_family_member_by_username") {
        const username = String(payload.p_username || "").trim();
        const invitation = {
          invitation_id: `fixture-invitation-${tables.get("family_invitations").length + 1}`,
          family_id: "fixture-family",
          family_name: "咻蛋之家",
          inviter_username: "小秀",
          invited_username: username,
          is_incoming: false,
        };
        tables.get("family_invitations").push(invitation);
        await route.fulfill(jsonResponse(request, { data: [invitation] }));
        return;
      }
      if (name === "update_family_name") {
        const familyName = String(payload.p_name || "").trim();
        tables.set("family_members", rowsFor("family_members", tables).map((member) => ({ ...member, family_name: familyName })));
        await route.fulfill(jsonResponse(request, { data: [{ family_name: familyName }] }));
        return;
      }
      if (name === "update_family_tagline") {
        const tagline = String(payload.p_tagline || "").trim();
        tables.set("family_members", rowsFor("family_members", tables).map((member) => ({ ...member, family_tagline: tagline })));
        await route.fulfill(jsonResponse(request, { data: [{ family_tagline: tagline }] }));
        return;
      }
      if (name === "get_my_notifications") await route.fulfill(jsonResponse(request, { data: rowsFor("notifications", tables) }));
      else if (name === "get_my_family_members") await route.fulfill(jsonResponse(request, { data: rowsFor("family_members", tables) }));
      else if (name === "get_my_family_invitations") await route.fulfill(jsonResponse(request, { data: rowsFor("family_invitations", tables) }));
      else await route.fulfill(jsonResponse(request, { data: [] }));
      return;
    }
    await route.fulfill(jsonResponse(request, { data: [] }));
  }

  return {
    async install(context) {
      await context.route("**/*", (route) => {
        const requestUrl = new URL(route.request().url());
        if (requestUrl.origin === new URL(WORKER_URL).origin || requestUrl.pathname.startsWith(`${FIXTURE_MEDIA_URL}/`)) return handle(route);
        return route.continue();
      });
    },
    requests,
    writes,
    uploads,
    rpcCalls,
    isSessionActive: () => fixtureSessionActive,
    async dispose(context) {
      await context.unroute("**/*");
    },
  };
}

export const cloudflareFixtureWorkerUrl = WORKER_URL;
