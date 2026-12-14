const API_URL = "/api";

function getToken(): string | null {
  return localStorage.getItem("token");
}

async function fetchWithAuth(path: string, options: RequestInit = {}): Promise<Response> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> || {})
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return fetch(`${API_URL}${path}`, { ...options, headers });
}

// ============================================
// AUTH
// ============================================
export async function login(usernameOrEmail: string, password: string) {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usernameOrEmail, password })
  });
  return res.json();
}

export async function githubLogin(code: string) {
  const res = await fetch(`${API_URL}/auth/github`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code })
  });
  return res.json();
}

export async function getGithubOAuthUrl() {
  const res = await fetch(`${API_URL}/auth/github/url`);
  return res.json();
}

export async function signup(email: string, username: string, password: string, referralCode?: string, fingerprint?: string) {
  const res = await fetch(`${API_URL}/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, username, password, referralCode, fingerprint })
  });
  return res.json();
}

export async function verifyEmail(token: string) {
  const res = await fetch(`${API_URL}/auth/verify-email`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token })
  });
  return res.json();
}

export async function resendVerification(email: string) {
  const res = await fetch(`${API_URL}/auth/resend-verification`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email })
  });
  return res.json();
}

export async function logout() {
  await fetchWithAuth("/auth/logout", { method: "POST" });
  localStorage.removeItem("token");
}

export async function getMe() {
  const res = await fetchWithAuth("/auth/me");
  return res.json();
}

export async function updateUsername(username: string) {
  const res = await fetchWithAuth("/auth/username", {
    method: "PATCH",
    body: JSON.stringify({ username })
  });
  return res.json();
}

// ============================================
// TRANSFER COINS
// ============================================
export async function transferCoins(data: { 
  recipientUsername: string; 
  amount: number; 
  message?: string;
}) {
  const res = await fetchWithAuth("/users/transfer", {
    method: "POST",
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function createTransferLink(data: {
  amount: number;
  maxUses?: number;
  message?: string;
}) {
  const res = await fetchWithAuth("/users/transfer-link", {
    method: "POST",
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function claimTransferLink(linkId: string) {
  const res = await fetchWithAuth(`/users/transfer-link/${linkId}/claim`, {
    method: "POST"
  });
  return res.json();
}

export async function getTransferLinks() {
  const res = await fetchWithAuth("/users/transfer-links");
  return res.json();
}

// ============================================
// BOTS
// ============================================
export async function getBots() {
  const res = await fetchWithAuth("/bots");
  return res.json();
}

export async function deployBot(data: { phoneNumber?: string; botName?: string; sessionVar: string; isTrial?: boolean; device?: string; months?: number }) {
  const res = await fetchWithAuth("/bots/deploy", {
    method: "POST",
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function stopBot(id: string) {
  const res = await fetchWithAuth(`/bots/${id}/stop`, { method: "POST" });
  return res.json();
}

export async function startBot(id: string) {
  const res = await fetchWithAuth(`/bots/${id}/start`, { method: "POST" });
  return res.json();
}

export async function restartBot(id: string) {
  const res = await fetchWithAuth(`/bots/${id}/restart`, { method: "POST" });
  return res.json();
}

export async function renewBot(id: string, months: number) {
  const res = await fetchWithAuth(`/bots/${id}/renew`, {
    method: "POST",
    body: JSON.stringify({ months })
  });
  return res.json();
}

export async function deleteBot(id: string) {
  const res = await fetchWithAuth(`/bots/${id}/delete`, { method: "POST" });
  return res.json();
}

export async function getBotLogs(id: string) {
  const res = await fetchWithAuth(`/bots/${id}/logs`);
  return res.json();
}

export async function updateBotVars(id: string, session: string, device?: string, extraVars?: Record<string, string>) {
  const body: Record<string, unknown> = { session };
  if (device) body.device = device;
  if (extraVars && Object.keys(extraVars).length > 0) body.extraVars = extraVars;
  const res = await fetchWithAuth(`/bots/${id}/vars`, {
    method: "PATCH",
    body: JSON.stringify(body)
  });
  return res.json();
}

export async function getBotVars(id: string) {
  const res = await fetchWithAuth(`/bots/${id}/vars`);
  return res.json();
}

export async function checkTrial(phone: string) {
  const res = await fetchWithAuth(`/bots/trial-check/${phone}`);
  return res.json();
}

export async function getBotTemplateBySlug(slug: string) {
  const res = await fetch(`${API_URL}/bot-templates/slug/${slug}`);
  return res.json();
}

export async function deployBotWithTemplate(data: {
  botTemplateId: string;
  botName: string;
  sessionVar: string;
  device?: string;
  months?: number;
  extraVars?: Record<string, string>;
}) {
  const res = await fetchWithAuth("/bots/deploy-template", {
    method: "POST",
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function getTemplateAppVars(templateId: string): Promise<{ vars: { key: string; description: string; required: boolean; value: string }[]; sessionIdUrl: string }> {
  const res = await fetchWithAuth(`/bots/template-appvars/${templateId}`);
  return res.json();
}

// ============================================
// PAYMENTS - PACKAGES
// ============================================
export async function getPackages() {
  const res = await fetch(`${API_URL}/payments/packages`);
  return res.json();
}

// ============================================
// PAYMENTS - PETERPAY (Local Auto)
// ============================================
export async function initiatePeterPay(data: { packageId?: string; txAmount?: number; phone: string; network?: string }) {
  const res = await fetchWithAuth("/payments/peterpay/initiate", {
    method: "POST",
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function checkPeterPayStatus(reference: string) {
  const res = await fetchWithAuth(`/payments/peterpay/status/${reference}`);
  return res.json();
}

// ============================================
// PAYMENTS - MINIPAY (International Manual)
// ============================================
export async function initiateMinipay(data: { txAmount: number }) {
  const res = await fetchWithAuth("/payments/minipay/initiate", {
    method: "POST",
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function uploadMinipayScreenshot(formData: FormData) {
  const res = await fetchWithAuth("/payments/minipay/upload", {
    method: "POST",
    body: formData,
    headers: {}
  });
  return res.json();
}

export async function verifyMinipayPayment(data: { reference: string; status: "success" | "failed" }) {
  const res = await fetchWithAuth("/payments/minipay/verify", {
    method: "POST",
    body: JSON.stringify(data)
  });
  return res.json();
}

// ============================================
// PAYMENTS - PAYPAL (International)
// ============================================
export async function initiatePayPalPayment(data: { amount: number; currency: string }) {
  const res = await fetchWithAuth("/payments/paypal/initiate", {
    method: "POST",
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function verifyPayPalPayment(data: { orderId: string }) {
  const res = await fetchWithAuth("/payments/paypal/verify", {
    method: "POST",
    body: JSON.stringify(data)
  });
  return res.json();
}

// ============================================
// PAYMENTS - GENERIC
// ============================================
export async function getMobileChargeStatus(reference: string) {
  const res = await fetchWithAuth(`/payments/peterpay/status/${reference}`);
  return res.json();
}

export async function getPaymentHistory() {
  const res = await fetchWithAuth("/payments/history");
  return res.json();
}

export async function getTransactions() {
  return getPaymentHistory();
}

// ============================================
// PAYMENTS - LEGACY (DEPRECATED)
// ============================================
export async function initiatePayment(_packageId: string) {
  console.warn("initiatePayment is deprecated. Use PeterPay or MiniPay.");
  return { error: "Payment method not supported" };
}

export async function verifyPayment(_reference: string) {
  console.warn("verifyPayment is deprecated.");
  return { error: "Payment method not supported" };
}

export async function initiateCustomPayment(_tzsAmount: number, _txAmount: number) {
  console.warn("initiateCustomPayment is deprecated.");
  return { error: "Payment method not supported" };
}

// ============================================
// APPROVALS (Send Approval)
// ============================================
export async function sendApprovalRequest(data: {
  type: "topup" | "withdraw";
  amount: number;
  currency: string;
  method: "minipay" | "paypal";
  phone?: string;
  note?: string;
  screenshot?: File;
}) {
  const formData = new FormData();
  formData.append("type", data.type);
  formData.append("amount", String(data.amount));
  formData.append("currency", data.currency);
  formData.append("method", data.method);
  if (data.phone) formData.append("phone", data.phone);
  if (data.note) formData.append("note", data.note);
  if (data.screenshot) formData.append("screenshot", data.screenshot);

  const res = await fetchWithAuth("/payments/approval/request", {
    method: "POST",
    body: formData,
    headers: {}
  });
  return res.json();
}

export async function getApprovals(status?: "pending" | "approved" | "rejected") {
  const url = status ? `/payments/approval?status=${status}` : "/payments/approval";
  const res = await fetchWithAuth(url);
  return res.json();
}

export async function updateApproval(id: string, status: "approved" | "rejected", note?: string) {
  const res = await fetchWithAuth(`/payments/approval/${id}`, {
    method: "PUT",
    body: JSON.stringify({ status, note })
  });
  return res.json();
}

// ============================================
// COUPONS
// ============================================
export async function claimCoupon(code: string) {
  const res = await fetchWithAuth("/coupons/claim", {
    method: "POST",
    body: JSON.stringify({ code })
  });
  return res.json();
}

// ============================================
// PANELS
// ============================================
export async function getPanelPlans() {
  const res = await fetch(`${API_URL}/panels/plans`);
  return res.json();
}

export async function getMyPanels() {
  const res = await fetchWithAuth("/panels/my");
  return res.json();
}

export async function purchasePanel(planId: string) {
  const res = await fetchWithAuth("/panels/purchase", {
    method: "POST",
    body: JSON.stringify({ planId })
  });
  return res.json();
}

export async function purchaseAdminPanel() {
  const res = await fetchWithAuth("/panels/purchase-admin", { method: "POST" });
  return res.json();
}

export async function deletePanel(id: string) {
  const res = await fetchWithAuth(`/panels/my/${id}`, { method: "DELETE" });
  return res.json();
}

export async function getAdminPanelPlans() {
  const res = await fetchWithAuth("/panels/plans");
  return res.json();
}

export async function createAdminPanelPlan(data: {
  name: string;
  description: string;
  txCost: number;
  ram: string;
  disk: string;
  cpu: string;
  isBestDeal: boolean;
}) {
  const res = await fetchWithAuth("/panels/admin/plans", {
    method: "POST",
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function deleteAdminPanelPlan(id: string) {
  const res = await fetchWithAuth(`/panels/admin/plans/${id}`, { method: "DELETE" });
  return res.json();
}

export async function getAdminPanels() {
  const res = await fetchWithAuth("/panels/admin/all");
  return res.json();
}

export async function deleteAdminPanel(id: string) {
  const res = await fetchWithAuth(`/panels/admin/panel/${id}`, { method: "DELETE" });
  return res.json();
}

export async function getAdminAllPanels() {
  return getAdminPanels();
}

// ============================================
// BANNERS
// ============================================
export async function getBanners() {
  const res = await fetch(`${API_URL}/admin/banners`);
  return res.json();
}

export async function createBanner(data: {
  imageUrl: string;
  link: string;
  title: string;
  description?: string;
  platform?: string;
  order?: number;
  active?: boolean;
}) {
  const res = await fetchWithAuth("/admin/banners", {
    method: "POST",
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function updateBanner(id: string, data: any) {
  const res = await fetchWithAuth(`/admin/banners/${id}`, {
    method: "PUT",
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function deleteBanner(id: string) {
  const res = await fetchWithAuth(`/admin/banners/${id}`, { method: "DELETE" });
  return res.json();
}

// ============================================
// BOT TEMPLATES
// ============================================
export async function getBotTemplates() {
  const res = await fetchWithAuth("/bot-templates");
  return res.json();
}

export async function addBotTemplate(data: { name: string; githubRepo: string; sessionIdUrl: string; costTx: number }) {
  const res = await fetchWithAuth("/bot-templates", {
    method: "POST",
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function deleteBotTemplate(id: string) {
  const res = await fetchWithAuth(`/bot-templates/${id}`, { method: "DELETE" });
  return res.json();
}

export async function refreshBotTemplateImage(id: string) {
  const res = await fetchWithAuth(`/bot-templates/${id}/refresh-image`, { method: "POST" });
  return res.json();
}

// ============================================
// ADMIN - USERS (FULL CRUD)
// ============================================
export async function getAdminUsers() {
  const res = await fetchWithAuth("/admin/users");
  return res.json();
}

export async function getUserById(id: string) {
  const res = await fetchWithAuth(`/admin/users/${id}`);
  return res.json();
}

export async function updateUser(id: string, data: any) {
  const res = await fetchWithAuth(`/admin/users/${id}`, {
    method: "PUT",
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function deleteUser(id: string) {
  const res = await fetchWithAuth(`/admin/users/${id}`, { method: "DELETE" });
  return res.json();
}

export async function banUser(id: string, reason?: string) {
  const res = await fetchWithAuth(`/admin/users/${id}/ban`, {
    method: "POST",
    body: JSON.stringify({ reason })
  });
  return res.json();
}

export async function unbanUser(id: string) {
  const res = await fetchWithAuth(`/admin/users/${id}/unban`, { method: "POST" });
  return res.json();
}

export async function grantTx(id: string, amount: number) {
  const res = await fetchWithAuth(`/admin/users/${id}/tx`, {
    method: "POST",
    body: JSON.stringify({ amount })
  });
  return res.json();
}

export async function subtractTx(id: string, amount: number) {
  const res = await fetchWithAuth(`/admin/users/${id}/subtract-tx`, {
    method: "POST",
    body: JSON.stringify({ amount })
  });
  return res.json();
}

export async function resetPassword(id: string, password: string) {
  const res = await fetchWithAuth(`/admin/users/${id}/password`, {
    method: "POST",
    body: JSON.stringify({ password })
  });
  return res.json();
}

// ============================================
// ADMIN - BOTS (FULL CRUD)
// ============================================
export async function getAdminBots() {
  const res = await fetchWithAuth("/admin/bots");
  return res.json();
}

export async function updateBot(id: string, data: any) {
  const res = await fetchWithAuth(`/admin/bots/${id}`, {
    method: "PUT",
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function deleteAdminBot(id: string) {
  const res = await fetchWithAuth(`/admin/bots/${id}`, { method: "DELETE" });
  return res.json();
}

export async function stopAdminBot(id: string) {
  const res = await fetchWithAuth(`/admin/bots/${id}/stop`, { method: "POST" });
  return res.json();
}

export async function startAdminBot(id: string) {
  const res = await fetchWithAuth(`/admin/bots/${id}/start`, { method: "POST" });
  return res.json();
}

export async function restartAdminBot(id: string) {
  const res = await fetchWithAuth(`/admin/bots/${id}/restart`, { method: "POST" });
  return res.json();
}

export async function getAdminBotLogs(id: string) {
  const res = await fetchWithAuth(`/admin/bots/${id}/logs`);
  return res.json();
}

// ============================================
// ADMIN - TRANSACTIONS (FULL CRUD)
// ============================================
export async function getAdminTransactions() {
  const res = await fetchWithAuth("/admin/transactions");
  return res.json();
}

export async function updateTransaction(id: string, data: any) {
  const res = await fetchWithAuth(`/admin/transactions/${id}`, {
    method: "PUT",
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function deleteAdminTransaction(id: string) {
  const res = await fetchWithAuth(`/admin/transactions/${id}`, { method: "DELETE" });
  return res.json();
}

export async function deleteAdminTransactionsBulk(ids: string[]) {
  const res = await fetchWithAuth("/admin/transactions/bulk", {
    method: "DELETE",
    body: JSON.stringify({ ids })
  });
  return res.json();
}

export async function resolveStaleTransactions() {
  const res = await fetchWithAuth("/admin/transactions/resolve-stale", { method: "POST" });
  return res.json();
}

// ============================================
// ADMIN - COUPONS
// ============================================
export async function getAdminCoupons() {
  const res = await fetchWithAuth("/admin/coupons");
  return res.json();
}

export async function createCoupon(code: string, txAmount: number) {
  const res = await fetchWithAuth("/admin/coupons", {
    method: "POST",
    body: JSON.stringify({ code, txAmount })
  });
  return res.json();
}

export async function deleteCoupon(id: string) {
  const res = await fetchWithAuth(`/admin/coupons/${id}`, { method: "DELETE" });
  return res.json();
}

// ============================================
// ADMIN - REFERRALS
// ============================================
export async function getAdminReferrals() {
  const res = await fetchWithAuth("/admin/referrals");
  return res.json();
}

export async function deleteAllAdminReferrals() {
  const res = await fetchWithAuth("/admin/referrals/all", { method: "DELETE" });
  return res.json();
}

// ============================================
// ADMIN - TEAMS
// ============================================
export async function getAdminTeams() {
  const res = await fetchWithAuth("/admin/teams");
  return res.json();
}

export async function createAdminTeam(name: string, billingLabel: string) {
  const res = await fetchWithAuth("/admin/teams", {
    method: "POST",
    body: JSON.stringify({ name, billingLabel })
  });
  return res.json();
}

export async function updateAdminTeam(id: string, billingLabel: string, active?: boolean) {
  const body: Record<string, unknown> = { billingLabel };
  if (typeof active === "boolean") body.active = active;
  const res = await fetchWithAuth(`/admin/teams/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body)
  });
  return res.json();
}

export async function deleteAdminTeam(id: string) {
  const res = await fetchWithAuth(`/admin/teams/${id}`, { method: "DELETE" });
  return res.json();
}

// ============================================
// ADMIN - DATABASE
// ============================================
export async function getAdminDbStats() {
  const res = await fetchWithAuth("/admin/db/stats");
  return res.json();
}

export async function purgeAdminCollection(collection: string) {
  const res = await fetchWithAuth(`/admin/db/purge/${collection}`, { method: "DELETE" });
  return res.json();
}

export async function createDatabaseBackup(collections?: string[]) {
  const res = await fetchWithAuth("/admin/backup", {
    method: "POST",
    body: JSON.stringify({ collections: collections || "all" })
  });
  return res.json();
}

// ============================================
// ADMIN - BULK ACTIONS
// ============================================
export async function adminBulkAction(data: {
  ids: string[];
  action: "ban" | "unban" | "delete" | "grantTx";
  data?: any;
}) {
  const res = await fetchWithAuth("/admin/bulk/users", {
    method: "POST",
    body: JSON.stringify(data)
  });
  return res.json();
}

// ============================================
// ADMIN - STATS
// ============================================
export async function getAdminStats() {
  const res = await fetchWithAuth("/admin/stats");
  return res.json();
}

// ============================================
// ADMIN - ORPHAN APPS
// ============================================
export async function getOrphanHerokuApps() {
  const res = await fetchWithAuth("/admin/orphan-apps");
  return res.json();
}

export async function deleteOrphanApp(appName: string) {
  const res = await fetchWithAuth(`/admin/orphan-apps/${encodeURIComponent(appName)}`, { method: "DELETE" });
  return res.json();
}

// ============================================
// ADMIN - TUTORIALS
// ============================================
export async function getTutorials() {
  const res = await fetch(`${API_URL}/tutorials`);
  return res.json();
}

export async function getAdminTutorials() {
  const res = await fetchWithAuth("/admin/tutorials");
  return res.json();
}

export async function createAdminTutorial(data: { title: string; youtubeUrl: string; order?: number }) {
  const res = await fetchWithAuth("/admin/tutorials", {
    method: "POST",
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function deleteAdminTutorial(id: string) {
  const res = await fetchWithAuth(`/admin/tutorials/${id}`, { method: "DELETE" });
  return res.json();
}

// ============================================
// DEFAULT EXPORT
// ============================================
export default {
  // Auth
  login, githubLogin, getGithubOAuthUrl, signup, verifyEmail, resendVerification,
  logout, getMe, updateUsername,
  // Transfer
  transferCoins, createTransferLink, claimTransferLink, getTransferLinks,
  // Bots
  getBots, deployBot, stopBot, startBot, restartBot, renewBot, deleteBot,
  getBotLogs, updateBotVars, getBotVars, checkTrial,
  getBotTemplateBySlug, deployBotWithTemplate, getTemplateAppVars,
  // Payments
  getPackages, initiatePeterPay, checkPeterPayStatus,
  initiateMinipay, uploadMinipayScreenshot, verifyMinipayPayment,
  initiatePayPalPayment, verifyPayPalPayment,
  getMobileChargeStatus, getPaymentHistory, getTransactions,
  // Approvals
  sendApprovalRequest, getApprovals, updateApproval,
  // Coupons
  claimCoupon,
  // Panels
  getPanelPlans, getMyPanels, purchasePanel, purchaseAdminPanel, deletePanel,
  getAdminPanelPlans, createAdminPanelPlan, deleteAdminPanelPlan,
  getAdminPanels, deleteAdminPanel, getAdminAllPanels,
  // Banners
  getBanners, createBanner, updateBanner, deleteBanner,
  // Templates
  getBotTemplates, addBotTemplate, deleteBotTemplate, refreshBotTemplateImage,
  // Admin
  getAdminStats, getAdminUsers, getUserById, updateUser, deleteUser,
  banUser, unbanUser, grantTx, subtractTx, resetPassword,
  getAdminBots, updateBot, deleteAdminBot,
  stopAdminBot, startAdminBot, restartAdminBot, getAdminBotLogs,
  getAdminTransactions, updateTransaction, deleteAdminTransaction,
  deleteAdminTransactionsBulk, resolveStaleTransactions,
  getAdminCoupons, createCoupon, deleteCoupon,
  getAdminReferrals, deleteAllAdminReferrals,
  getAdminTeams, createAdminTeam, updateAdminTeam, deleteAdminTeam,
  getAdminDbStats, purgeAdminCollection, createDatabaseBackup,
  adminBulkAction,
  getOrphanHerokuApps, deleteOrphanApp,
  getTutorials, getAdminTutorials, createAdminTutorial, deleteAdminTutorial
};