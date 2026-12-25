// NestJS HTTP layer. Controllers are thin: resolve the site and session, call the shared Platform.
import {
  ArgumentsHost, Body, Catch, Controller, Delete, ExceptionFilter, Get, Global, Headers, HttpException, Inject, Module,
  Param, Patch, Post, Put, Query, Req, Res, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { fingerprint, makeLogo, normalizeImage } from './photos';
import { brandAsset } from './brand';
import { safeReturnUrl } from './payments';
import { type ActivityKind, type BrandKind, BRAND_KINDS, type GroupPagePatch, type Campaign, type MemberStatus, type AdminMemberFilter, type ClientPlatform, type ContentPage, type DemographicsWho, type KpiMetric, type ModerationDecision, type PhotoKind, type SuspendReason, type PhotoRating, type Platform, type ProfileFieldDef, RuleError, type SearchFilters, type SiteEvent, type NewsPost, type Tier, type Group, type GroupRole, type TeachInput, type LessonPatch, type LessonPattern, type TranslateRef, type WatchReason } from '@whatbox/core';
import type { Request, Response } from 'express';

export const PLATFORM = 'PLATFORM';

function bearer(auth?: string) {
  return auth?.startsWith('Bearer ') ? auth.slice(7) : undefined;
}
function clientPlatform(v?: string): ClientPlatform {
  return v === 'ios' || v === 'android' ? v : 'web';
}
/** Where a sign-in comes from, for the device list and "stay signed in". */
function signInMeta(r: Request, b?: { remember?: unknown; source?: unknown }) {
  return {
    ip: r.ip, userAgent: String(r.headers['user-agent'] ?? '').slice(0, 300),
    platform: clientPlatform(r.headers['x-client-platform'] as string), remember: b?.remember !== false,
    source: b?.source, // where a new member came from; cleaned in core (signup-source.ts), kept on new accounts only
  };
}

@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(e: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (e instanceof RuleError) return res.status(e.status).json({ code: e.code, message: e.message });
    if (e instanceof HttpException) return res.status(e.getStatus()).json({ code: 'http_' + e.getStatus(), message: e.message });
    console.error(e);
    return res.status(500).json({ code: 'internal', message: 'Something went wrong.' });
  }
}

abstract class SiteScoped {
  constructor(protected p: Platform) {}
  protected site(req: Request) {
    const key = (req.headers['x-site'] as string) || req.hostname;
    return this.p.resolveSite(key);
  }
  protected async ctx(req: Request) {
    const site = await this.site(req);
    return this.p.memberCtx(site, bearer(req.headers.authorization), clientPlatform(req.headers['x-client-platform'] as string));
  }
}

@Controller('v1')
export class PublicController extends SiteScoped {
  constructor(@Inject(PLATFORM) p: Platform) { super(p); }
  @Get('health') health() { return { ok: true }; }
  @Get('site') async site_(@Req() r: Request) { return this.p.publicSite(await this.site(r)); }
  @Get('site/pages') async pages(@Req() r: Request) { return this.p.publicPages(await this.site(r)); }
  // The public groups directory: a group's name and area, never who is in it.
  @Get('site/groups') async groups(@Req() r: Request) { return this.p.publicGroups(await this.site(r)); }
  // The site's logo and every favicon / app icon size, made from its uploads (packages/core/src/brand.ts).
  // Public on purpose: browsers, phones and email clients fetch these without signing in. ?v= changes on
  // every upload, so they can be cached for a long time.
  @Get('brand/:site/:file') async brand(@Param('site') slug: string, @Param('file') file: string, @Res() res: Response) {
    const site = await this.p.resolveSite(slug);
    const made = await brandAsset(this.p, site, file);
    if (!made) { res.status(404).set('Cache-Control', 'public, max-age=300').json({ code: 'not_found', message: 'No such file.' }); return; }
    res.set({ 'Content-Type': made.type, 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800', 'X-Content-Type-Options': 'nosniff', 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin' }).send(made.data);
  }
  @Get('site/pages/:slug') async page(@Req() r: Request, @Param('slug') slug: string) {
    return (await this.p.publicPage(await this.site(r), slug)) ?? null;
  }
  // Public "Report content" form: anyone can ask for content to be removed.
  @Post('site/takedown') async takedown(@Req() r: Request, @Body() b: any) {
    return this.p.submitTakedown(await this.site(r), { name: b?.name, contact: b?.contact, where: b?.where, details: b?.details, aboutMe: b?.aboutMe === true, honeypot: typeof b?.website === 'string' ? b.website : undefined, elapsedMs: typeof b?.elapsedMs === 'number' ? b.elapsedMs : undefined }, { ip: r.ip });
  }
  @Post('auth/start') async start(@Req() r: Request, @Body() b: { channel: 'email' | 'phone'; target: string }) {
    return this.p.startVerification(await this.site(r), b.channel, String(b.target ?? ''), { ip: r.ip });
  }
  @Post('auth/provider') async provider(@Req() r: Request, @Body() b: { provider: string; idToken: string; source?: unknown }) {
    if (b.provider !== 'apple' && b.provider !== 'google') throw new RuleError('bad_provider', 'Unknown sign-in option.');
    return this.p.signInWithProvider(await this.site(r), b.provider, String(b.idToken ?? ''), signInMeta(r, b));
  }
  @Get('auth/code-status/:id') async codeStatus(@Req() r: Request, @Param('id') id: string) {
    return this.p.codeStatus(await this.site(r), id);
  }
  @Post('auth/verify') async verify(@Req() r: Request, @Body() b: { challengeId: string; code: string; remember?: boolean; source?: unknown; password?: string }) {
    return this.p.verifyCode(await this.site(r), String(b.challengeId), String(b.code), { ...signInMeta(r, b), password: b.password ? String(b.password).slice(0, 200) : undefined });
  }
  @Post('auth/password') async password(@Req() r: Request, @Body() b: { email?: string; password?: string; remember?: boolean }) {
    return this.p.signInWithPassword(await this.site(r), String(b.email ?? ''), String(b.password ?? '').slice(0, 200), signInMeta(r, b));
  }
  @Post('auth/passkey/options') async passkeyOptions(@Req() r: Request) {
    return this.p.passkeySignInStart(await this.site(r), { ip: r.ip });
  }
  @Post('auth/passkey') async passkey(@Req() r: Request, @Body() b: { ticket?: string; response?: unknown; remember?: boolean }) {
    return this.p.signInWithPasskey(await this.site(r), String(b.ticket ?? ''), b.response, signInMeta(r, b));
  }
  @Post('auth/sign-out-everywhere') async signOutEverywhere(@Req() r: Request) {
    return this.p.signOutEverywhere(await this.ctx(r));
  }
  // Lost access to the old email: the new address is confirmed with a code from auth/start first.
  @Post('auth/email-change') async emailChange(@Req() r: Request, @Body() b: { challengeId?: string; code?: string; oldEmail?: string; details?: string }) {
    return this.p.requestEmailChange(await this.site(r), {
      challengeId: String(b.challengeId ?? ''), code: String(b.code ?? ''), oldEmail: String(b.oldEmail ?? ''), details: String(b.details ?? ''),
    }, { ip: r.ip });
  }
  // From the unsubscribe page the email links to.
  @Post('unsubscribe') async unsubscribe(@Req() r: Request, @Body() b: { m?: string; t?: string }) {
    return this.p.unsubscribe(await this.site(r), String(b.m ?? ''), String(b.t ?? ''));
  }
  @Post('auth/sign-out') async signOut(@Req() r: Request) {
    const t = bearer(r.headers.authorization);
    if (t) await this.p.signOut(await this.site(r), t);
    return { ok: true };
  }
}

// Site events, members only.
@Controller('v1/events')
export class EventsController extends SiteScoped {
  constructor(@Inject(PLATFORM) p: Platform) { super(p); }
  @Get() async list(@Req() r: Request, @Query('when') when?: string) { return this.p.events(await this.ctx(r), when === 'past' ? 'past' : 'upcoming'); }
  @Get(':id') async one(@Req() r: Request, @Param('id') id: string) { return this.p.event(await this.ctx(r), id); }
  @Put(':id/rsvp') async rsvp(@Req() r: Request, @Param('id') id: string, @Body() b: { status: 'going' | 'interested' | 'cant' | null }) {
    return this.p.rsvp(await this.ctx(r), id, b?.status ?? null);
  }
}

// Regional groups, members only. Moderator actions check the member's role in the group.
@Controller('v1/groups')
export class GroupsController extends SiteScoped {
  constructor(@Inject(PLATFORM) p: Platform) { super(p); }
  @Get() async list(@Req() r: Request) { return this.p.groups(await this.ctx(r)); }
  @Get(':id') async one(@Req() r: Request, @Param('id') id: string) { return this.p.group(await this.ctx(r), id); }
  @Post(':id/join') async join(@Req() r: Request, @Param('id') id: string, @Body() b: { answers?: unknown }) {
    return this.p.joinGroup(await this.ctx(r), id, Array.isArray(b?.answers) ? b.answers.map((x) => String(x ?? '')) : []);
  }
  @Post(':id/leave') async leave(@Req() r: Request, @Param('id') id: string) { return this.p.leaveGroup(await this.ctx(r), id); }
  @Get(':id/chat') async chat(@Req() r: Request, @Param('id') id: string) { return this.p.groupChat(await this.ctx(r), id); }
  @Post(':id/chat') async post(@Req() r: Request, @Param('id') id: string, @Body() b: { body?: string }) {
    return this.p.postGroupChat(await this.ctx(r), id, String(b?.body ?? ''));
  }
  @Delete(':id/posts/:post') async removePost(@Req() r: Request, @Param('id') id: string, @Param('post') post: string) {
    return this.p.removeGroupPost(await this.ctx(r), id, post);
  }
  @Post(':id/announcements') async announce(@Req() r: Request, @Param('id') id: string, @Body() b: { body?: string }) {
    return this.p.postGroupAnnouncement(await this.ctx(r), id, String(b?.body ?? ''));
  }
  @Get(':id/requests') async requests(@Req() r: Request, @Param('id') id: string) { return this.p.groupRequests(await this.ctx(r), id); }
  @Post(':id/requests/:member') async decide(@Req() r: Request, @Param('id') id: string, @Param('member') m: string, @Body() b: { decision?: string }) {
    return this.p.decideGroupRequest(await this.ctx(r), id, m, b?.decision === 'approve' ? 'approve' : 'decline');
  }
  @Get(':id/roster') async roster(@Req() r: Request, @Param('id') id: string) { return this.p.groupRoster(await this.ctx(r), id); }
  @Get(':id/hidden-posts') async hiddenPosts(@Req() r: Request, @Param('id') id: string) { return this.p.groupHiddenPosts(await this.ctx(r), id); }
  @Delete(':id/roster/:member') async removeMember(@Req() r: Request, @Param('id') id: string, @Param('member') m: string) {
    return this.p.removeGroupMember(await this.ctx(r), id, m);
  }
  // The organizer's logo: resized to a PNG here (and a plain background cleared unless clean=false).
  @Post(':id/logo')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  async logo(@Req() r: Request, @Param('id') id: string, @UploadedFile() file: { buffer: Buffer } | undefined, @Body() b: { clean?: string }) {
    const ctx = await this.ctx(r);
    if (!file?.buffer?.length) throw new RuleError('no_file', 'Choose an image to upload.');
    return this.p.setGroupLogo(ctx, id, await makeLogo(file.buffer, b?.clean !== 'false'));
  }
  @Delete(':id/logo') async delLogo(@Req() r: Request, @Param('id') id: string) { return this.p.setGroupLogo(await this.ctx(r), id, null); }
  @Patch(':id') async updatePage(@Req() r: Request, @Param('id') id: string, @Body() b: GroupPagePatch) {
    return this.p.updateGroupPage(await this.ctx(r), id, b ?? {});
  }
  @Post(':id/roster/:member/moderator') async setModerator(@Req() r: Request, @Param('id') id: string, @Param('member') m: string, @Body() b: { on?: boolean }) {
    return this.p.setGroupModerator(await this.ctx(r), id, m, b?.on === true);
  }
  @Put(':id/events') async saveEvent(@Req() r: Request, @Param('id') id: string, @Body() b: Partial<SiteEvent>) {
    return this.p.saveGroupEvent(await this.ctx(r), id, b ?? {});
  }
}

// Places for sign-up and profile. Signed-in members only, so it can't be used as a free geocoder.
@Controller('v1/geo')
export class GeoController extends SiteScoped {
  constructor(@Inject(PLATFORM) p: Platform) { super(p); }
  @Get('countries') async countries(@Req() r: Request) { await this.ctx(r); return this.p.geoCountries(); }
  @Get('search') async search(@Req() r: Request, @Query('country') country?: string, @Query('q') q?: string) {
    await this.ctx(r); return this.p.geoSearch(country, String(q ?? ''));
  }
  @Get('near') async near(@Req() r: Request, @Query('lat') lat: string, @Query('lng') lng: string) {
    await this.ctx(r); return this.p.geoNear(Number(lat), Number(lng));
  }
}

@Controller('v1/me')
export class MeController extends SiteScoped {
  constructor(@Inject(PLATFORM) p: Platform) { super(p); }
  // Settings > Sign-in and security
  @Get('security') async security(@Req() r: Request) { return this.p.security(await this.ctx(r), bearer(r.headers.authorization)!); }
  @Post('security/confirm/start') async confirmStart(@Req() r: Request) { return this.p.reauthStart(await this.ctx(r), { ip: r.ip }); }
  @Post('security/confirm') async confirm(@Req() r: Request, @Body() b: { challengeId?: string; code?: string; password?: string }) {
    return this.p.reauth(await this.ctx(r), bearer(r.headers.authorization)!, {
      challengeId: b.challengeId ? String(b.challengeId) : undefined, code: b.code ? String(b.code) : undefined, password: b.password ? String(b.password).slice(0, 200) : undefined,
    }, { ip: r.ip });
  }
  @Put('security/password') async setPassword(@Req() r: Request, @Body() b: { password?: string }) {
    return this.p.setPassword(await this.ctx(r), bearer(r.headers.authorization)!, String(b.password ?? ''));
  }
  @Delete('security/password') async removePassword(@Req() r: Request) { return this.p.removePassword(await this.ctx(r), bearer(r.headers.authorization)!); }
  @Post('security/passkeys/options') async passkeyRegOptions(@Req() r: Request) { return this.p.passkeyRegisterStart(await this.ctx(r), bearer(r.headers.authorization)!); }
  @Post('security/passkeys') async addPasskey(@Req() r: Request, @Body() b: { ticket?: string; response?: unknown; name?: string }) {
    return this.p.passkeyRegisterFinish(await this.ctx(r), bearer(r.headers.authorization)!, String(b.ticket ?? ''), b.response, b.name ? String(b.name) : undefined);
  }
  @Delete('security/passkeys/:id') async removePasskey(@Req() r: Request, @Param('id') id: string) {
    return this.p.removePasskey(await this.ctx(r), bearer(r.headers.authorization)!, id);
  }
  @Delete('security/devices/:id') async signOutDevice(@Req() r: Request, @Param('id') id: string) {
    return this.p.signOutDevice(await this.ctx(r), bearer(r.headers.authorization)!, id);
  }
  @Post('security/devices/sign-out-others') async signOutOthers(@Req() r: Request) {
    return this.p.signOutOthers(await this.ctx(r), bearer(r.headers.authorization)!);
  }
  @Get() async me(@Req() r: Request) { return this.p.myProfile(await this.ctx(r)); }
  @Get('preview') async preview(@Req() r: Request) { return this.p.previewProfile(await this.ctx(r)); }
  @Patch() async update(@Req() r: Request, @Body() b: any) { return this.p.updateProfile(await this.ctx(r), b); }
  @Post('photos') async addPhoto(@Req() r: Request, @Body() b: any) {
    // JSON route: placeholder tones (tests) or data URIs when PHOTO_STORE=inline. Real files use /photos/upload.
    return this.p.addPhoto(await this.ctx(r), { kind: b.kind, rating: b.rating, url: b.url, tone: b.tone, consent: b.consent === true, replaces: b.replaces });
  }
  @Post('photos/upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  async uploadPhoto(@Req() r: Request, @UploadedFile() file: { buffer: Buffer } | undefined, @Body() b: { kind?: string; rating?: string; consent?: string; replaces?: string }) {
    const ctx = await this.ctx(r);
    if (!file?.buffer?.length) throw new RuleError('no_file', 'Choose a photo to upload.');
    const img = await normalizeImage(file.buffer);
    const fp = await fingerprint(img.data).catch(() => undefined);
    return this.p.addPhoto(ctx, { kind: b.kind as PhotoKind, rating: b.rating as PhotoRating, file: img, consent: b.consent === 'true', fingerprint: fp, replaces: b.replaces });
  }
  @Patch('photos/:id') async updPhoto(@Req() r: Request, @Param('id') id: string, @Body() b: any) {
    return this.p.updatePhoto(await this.ctx(r), id, { kind: b.kind, rating: b.rating, consent: b.consent === true });
  }
  @Delete('photos/:id') async delPhoto(@Req() r: Request, @Param('id') id: string) { return this.p.deletePhoto(await this.ctx(r), id); }
  @Post('push') async push(@Req() r: Request, @Body() b: { token?: string; platform?: string }) {
    const pf = b.platform === 'ios' || b.platform === 'android' ? b.platform : 'web';
    return this.p.registerPush(await this.ctx(r), String(b.token ?? ''), pf);
  }
  @Post('delete') async del(@Req() r: Request, @Body() b: { confirm?: string }) { return this.p.deleteAccount(await this.ctx(r), String(b.confirm ?? '')); }
  @Post('tier') async tier(@Req() r: Request, @Body() b: { tier: Tier }) { return this.p.setTier(await this.ctx(r), b.tier); }
  @Post('checkout') async checkout(@Req() r: Request, @Body() b: { tier?: string; returnUrl?: string; cancelUrl?: string }) {
    const c = await this.ctx(r);
    const returnUrl = safeReturnUrl(c.site, b.returnUrl), cancelUrl = safeReturnUrl(c.site, b.cancelUrl);
    if (!returnUrl || !cancelUrl) throw new RuleError('bad_return', 'Return address is not allowed.');
    return this.p.startCheckout(c, b.tier === 'vip' ? 'vip' : 'paid', { returnUrl, cancelUrl });
  }
  @Post('subscription/cancel') async cancelSub(@Req() r: Request) { return this.p.cancelSubscription(await this.ctx(r)); }
  @Post('id-check') async idCheck(@Req() r: Request, @Body() b: { returnUrl?: string }) {
    const c = await this.ctx(r);
    const returnUrl = safeReturnUrl(c.site, b.returnUrl);
    if (!returnUrl) throw new RuleError('bad_return', 'Return address is not allowed.');
    return this.p.startIdCheck(c, returnUrl);
  }
  @Get('private-access') async access(@Req() r: Request) { return this.p.accessLists(await this.ctx(r)); }
  @Post('private-access/:viewerId') async decide(@Req() r: Request, @Param('viewerId') v: string, @Body() b: { action: 'grant' | 'deny' | 'revoke' }) {
    return this.p.decideAccess(await this.ctx(r), v, b.action);
  }
}

@Controller('v1/members')
export class MembersController extends SiteScoped {
  constructor(@Inject(PLATFORM) p: Platform) { super(p); }
  @Get() async search(@Req() r: Request, @Query('q') q?: string) {
    const f: SearchFilters = q ? JSON.parse(q) : {};
    return this.p.search(await this.ctx(r), f);
  }
  @Get(':id') async profile(@Req() r: Request, @Param('id') id: string) { return this.p.profile(await this.ctx(r), id); }
  @Post(':id/like') async like(@Req() r: Request, @Param('id') id: string) { return this.p.like(await this.ctx(r), id, true); }
  @Post(':id/favorite') async fav(@Req() r: Request, @Param('id') id: string) { return this.p.favorite(await this.ctx(r), id, true); }
  @Delete(':id/favorite') async unfav(@Req() r: Request, @Param('id') id: string) { return this.p.favorite(await this.ctx(r), id, false); }
  @Post(':id/pass') async pass(@Req() r: Request, @Param('id') id: string) { return this.p.pass(await this.ctx(r), id); }
  @Delete(':id/like') async unlike(@Req() r: Request, @Param('id') id: string) { return this.p.like(await this.ctx(r), id, false); }
  @Post(':id/block') async block(@Req() r: Request, @Param('id') id: string) { return this.p.block(await this.ctx(r), id, true); }
  @Delete(':id/block') async unblock(@Req() r: Request, @Param('id') id: string) { return this.p.block(await this.ctx(r), id, false); }
  @Post(':id/report') async report(@Req() r: Request, @Param('id') id: string, @Body() b: { reason?: string; messageId?: string; photoId?: string; groupPostId?: string }) {
    const about = { ...(typeof b.messageId === 'string' ? { messageId: b.messageId } : {}), ...(typeof b.photoId === 'string' ? { photoId: b.photoId } : {}), ...(typeof b.groupPostId === 'string' ? { groupPostId: b.groupPostId } : {}) };
    return this.p.report(await this.ctx(r), id, String(b.reason ?? ''), about);
  }
  @Post(':id/photos/:photoId/reveal') async reveal(@Req() r: Request, @Param('id') id: string, @Param('photoId') ph: string) {
    return this.p.revealPhoto(await this.ctx(r), id, ph);
  }
  @Post(':id/private-access') async request(@Req() r: Request, @Param('id') id: string) { return { status: await this.p.requestAccess(await this.ctx(r), id) }; }
}

@Controller('v1')
export class SocialController extends SiteScoped {
  constructor(@Inject(PLATFORM) p: Platform) { super(p); }
  @Get('discover') async discover(@Req() r: Request) { return this.p.discover(await this.ctx(r)); }
  @Get('home') async home(@Req() r: Request) { return this.p.home(await this.ctx(r)); }
  @Get('news') async news(@Req() r: Request) { return this.p.news(await this.ctx(r)); }
  @Get('activity/:kind') async activity(@Req() r: Request, @Param('kind') kind: ActivityKind) {
    return this.p.activity(await this.ctx(r), kind);
  }
  @Get('conversations') async list(@Req() r: Request) { return this.p.conversations(await this.ctx(r)); }
  @Get('feedback') async feedback(@Req() r: Request) { return this.p.myFeedback(await this.ctx(r)); }
  @Post('feedback') async sendFeedback(@Req() r: Request, @Body() b: { topic?: string; body?: string; feedbackId?: string }) {
    return this.p.sendFeedback(await this.ctx(r), { topic: b?.topic, body: b?.body, feedbackId: b?.feedbackId });
  }
  @Get('conversations/unread') async unread(@Req() r: Request) { return { count: await this.p.unreadCount(await this.ctx(r)) }; }
  @Get('conversations/:id') async conv(@Req() r: Request, @Param('id') id: string) { return this.p.conversation(await this.ctx(r), id); }
  @Post('conversations/:id') async send(@Req() r: Request, @Param('id') id: string, @Body() b: { body: string }) {
    return this.p.send(await this.ctx(r), id, String(b.body ?? ''));
  }
  @Delete('conversations/:id') async deleteConv(@Req() r: Request, @Param('id') id: string) { return this.p.deleteConversation(await this.ctx(r), id); }
  @Post('conversations/:id/share-contact') async share(@Req() r: Request, @Param('id') id: string) { return this.p.shareContact(await this.ctx(r), id); }
  @Delete('conversations/:id/share-contact') async unshare(@Req() r: Request, @Param('id') id: string) { return this.p.stopSharingContact(await this.ctx(r), id); }
  // "See translation" on a profile or message: the server looks the text up itself.
  @Post('translate') async translate(@Req() r: Request, @Body() b: { memberId?: unknown; field?: unknown; messageId?: unknown }) {
    return this.p.translate(await this.ctx(r), translateRef(b));
  }
}

function translateRef(b: { memberId?: unknown; field?: unknown; messageId?: unknown }): TranslateRef {
  if (typeof b.messageId === 'string') return { messageId: b.messageId };
  if (typeof b.memberId === 'string' && typeof b.field === 'string') return { memberId: b.memberId, field: b.field };
  throw new RuleError('bad_request', 'Say what to translate.');
}

// Processors call this. No member auth: the gateway verifies the processor's signature instead.
@Controller('v1/webhooks')
export class WebhookController {
  constructor(@Inject(PLATFORM) private p: Platform) {}
  @Post(':provider/:site') async hook(@Req() r: Request, @Param('provider') provider: string, @Param('site') slug: string, @Body() b: unknown) {
    const site = await this.p.resolveSite(slug, { allowSuspended: true }); // cancellations still apply
    return this.p.handlePaymentWebhook(site, provider, r.headers as Record<string, string | undefined>, b, JSON.stringify(b ?? null));
  }
}

// ID verification vendors call this. The verifier checks the vendor's signature; the site comes from the session's reference.
@Controller('v1/idv')
export class IdWebhookController {
  constructor(@Inject(PLATFORM) private p: Platform) {}
  @Post(':provider') async hook(@Req() r: Request, @Param('provider') provider: string, @Body() b: unknown) {
    const raw = (r as Request & { rawBody?: string }).rawBody ?? '';
    return this.p.handleIdWebhook(provider, r.headers as Record<string, string | undefined>, b, raw);
  }
}

@Controller('v1/admin')
export class AdminController {
  constructor(@Inject(PLATFORM) private p: Platform) {}
  private admin(auth?: string) { return this.p.adminFromToken(bearer(auth)); }
  @Post('auth/start') start(@Req() r: Request, @Body() b: { email: string }) { return this.p.adminStart(String(b.email ?? ''), { ip: r.ip }); }
  @Post('auth/verify') verify(@Body() b: { challengeId: string; code: string }) { return this.p.adminVerify(String(b.challengeId), String(b.code)); }
  @Post('auth/sign-out') signOut(@Headers('authorization') a: string, @Body() b: { everywhere?: boolean }) { return this.p.adminSignOut(bearer(a), !!b?.everywhere); }
  @Get('me') async me(@Headers('authorization') a: string) {
    const ad = await this.admin(a);
    return { admin: { id: ad.id, email: ad.email, name: ad.name, role: ad.role, accountName: await this.p.adminAccountName(ad) }, sites: await this.p.adminSites(ad) };
  }
  @Get('sites/:site') async site(@Headers('authorization') a: string, @Param('site') s: string) { return this.p.adminSite(await this.admin(a), s); }
  @Get('audit') async audit(@Headers('authorization') a: string, @Query('site') s?: string) { return this.p.adminAudit(await this.admin(a), s || undefined); }
  // WhatBox platform admins
  @Get('platform') async platform(@Headers('authorization') a: string, @Query('month') m?: string) { return this.p.platformOverview(await this.admin(a), m); }
  @Post('platform/sites') async newSite(@Headers('authorization') a: string, @Body() b: any) { return this.p.platformCreateSite(await this.admin(a), b ?? {}); }
  @Patch('platform/sites/:site') async platSite(@Headers('authorization') a: string, @Param('site') s: string, @Body() b: any) {
    return this.p.platformUpdateSite(await this.admin(a), s, b ?? {});
  }
  @Post('platform/owners') async owner(@Headers('authorization') a: string, @Body() b: any) { return this.p.platformSaveOwner(await this.admin(a), b ?? {}); }
  @Get('platform/ai') async ai(@Headers('authorization') a: string, @Query('month') m?: string) { return this.p.platformAi(await this.admin(a), m); }
  @Post('platform/ai/callers') async aiAdd(@Headers('authorization') a: string, @Body() b: any) { return this.p.platformAiAddCaller(await this.admin(a), b ?? {}); }
  @Patch('platform/ai/callers/:id') async aiUpd(@Headers('authorization') a: string, @Param('id') id: string, @Body() b: any) {
    return this.p.platformAiUpdateCaller(await this.admin(a), id, b ?? {});
  }
  @Post('platform/ai/callers/:id/key') async aiKey(@Headers('authorization') a: string, @Param('id') id: string) { return this.p.platformAiReplaceKey(await this.admin(a), id); }
  @Delete('platform/owners/:id') async delOwner(@Headers('authorization') a: string, @Param('id') id: string) { return this.p.platformDeleteOwner(await this.admin(a), id); }
  @Post('platform/accounts') async saveAcct(@Headers('authorization') a: string, @Body() b: any) { return this.p.platformSaveAccount(await this.admin(a), b ?? {}); }
  @Delete('platform/accounts/:id') async delAccount(@Headers('authorization') a: string, @Param('id') id: string) { return this.p.platformDeleteAccount(await this.admin(a), id); }
  @Get('sites/:site/reddit-server') async redditServer(@Headers('authorization') a: string, @Param('site') s: string) {
    return this.p.adminRedditServer(await this.admin(a), s);
  }
  @Post('sites/:site/reddit-server/test') async redditServerTest(@Headers('authorization') a: string, @Param('site') s: string) {
    return this.p.adminRedditServer(await this.admin(a), s, true);
  }
  @Get('sites/:site/meta-server') async metaServer(@Headers('authorization') a: string, @Param('site') s: string) {
    return this.p.adminMetaServer(await this.admin(a), s);
  }
  @Post('sites/:site/meta-server/test') async metaServerTest(@Headers('authorization') a: string, @Param('site') s: string, @Body() b: { testCode?: string }) {
    return this.p.adminMetaServer(await this.admin(a), s, String(b?.testCode ?? ''));
  }
  @Patch('sites/:site') async upd(@Headers('authorization') a: string, @Param('site') s: string, @Body() b: any) {
    return this.p.adminUpdateSite(await this.admin(a), s, b);
  }
  @Put('sites/:site/fields/:key') async field(@Headers('authorization') a: string, @Param('site') s: string, @Body() b: ProfileFieldDef) {
    return this.p.adminSaveField(await this.admin(a), s, b);
  }
  @Delete('sites/:site/fields/:key') async delField(@Headers('authorization') a: string, @Param('site') s: string, @Param('key') k: string) {
    return this.p.adminDeleteField(await this.admin(a), s, k);
  }
  @Get('sites/:site/stats') async stats(@Headers('authorization') a: string, @Param('site') s: string) { return this.p.adminStats(await this.admin(a), s); }
  @Get('sites/:site/dashboard') async dashboard(@Headers('authorization') a: string, @Param('site') s: string, @Query('days') d?: string) {
    return this.p.adminDashboard(await this.admin(a), s, Number(d));
  }
  // Every site the admin may see (all for WhatBox, their own for an owner).
  @Get('sites/:site/dashboard/detail') async dashboardDetail(@Headers('authorization') a: string, @Param('site') s: string,
    @Query('metric') m: string, @Query('from') from: string, @Query('to') to?: string) {
    return this.p.adminKpiDetail(await this.admin(a), s, m as KpiMetric, String(from ?? ''), to || undefined);
  }
  @Get('sites/:site/member-places') async memberPlaces(@Headers('authorization') a: string, @Param('site') s: string) {
    return this.p.adminMemberPlaces(await this.admin(a), s);
  }
  // region missing = the whole country; region= (empty) = members with no state or region given.
  @Get('sites/:site/member-places/list') async memberPlaceList(@Headers('authorization') a: string, @Param('site') s: string,
    @Query('country') c: string, @Query('region') r?: string, @Query('page') page?: string) {
    return this.p.adminMemberPlaceList(await this.admin(a), s, String(c ?? ''), typeof r === 'string' ? r : undefined, Number(page) || 1);
  }
  @Get('sites/:site/demographics') async demographics(@Headers('authorization') a: string, @Param('site') s: string, @Query('who') who = 'current') {
    return this.p.adminDemographics(await this.admin(a), s, who as DemographicsWho);
  }
  // bar= (empty) = members who haven't answered.
  @Get('sites/:site/demographics/list') async demographicList(@Headers('authorization') a: string, @Param('site') s: string,
    @Query('group') g: string, @Query('who') who = 'current', @Query('bar') bar?: string, @Query('page') page?: string) {
    return this.p.adminDemographicList(await this.admin(a), s, who as DemographicsWho, String(g ?? ''), String(bar ?? ''), Number(page) || 1);
  }
  @Get('dashboard') async dashboardAll(@Headers('authorization') a: string, @Query('days') d?: string) { return this.p.adminDashboardAll(await this.admin(a), Number(d)); }
  @Get('sites/:site/moderation') async mod(@Headers('authorization') a: string, @Param('site') s: string, @Query('status') st = 'pending', @Query('kind') kind?: string, @Query('confidence') confidence?: string, @Query('level') level?: string, @Query('type') type?: string) {
    return this.p.adminModeration(await this.admin(a), s, st as any, { kind: kind || undefined, confidence: confidence || undefined, level: level || undefined, type: type || undefined });
  }
  @Get('sites/:site/moderation-counts') async modCounts(@Headers('authorization') a: string, @Param('site') s: string) {
    return this.p.adminModerationCounts(await this.admin(a), s);
  }
  @Get('sites/:site/moderation-levels') async modLevels(@Headers('authorization') a: string, @Param('site') s: string) {
    return this.p.adminModerationLevels(await this.admin(a), s);
  }
  @Get('sites/:site/moderation-risk') async riskBuckets(@Headers('authorization') a: string, @Param('site') s: string) {
    return this.p.adminRiskBuckets(await this.admin(a), s);
  }
  @Post('sites/:site/moderation-risk') async bulkRisk(@Headers('authorization') a: string, @Param('site') s: string, @Body() b: { confidence: 'high' | 'medium' | 'low'; decision: 'approve' | 'reject'; expected?: number }) {
    return this.p.adminBulkRisk(await this.admin(a), s, b.confidence, b.decision, typeof b.expected === 'number' ? b.expected : undefined);
  }
  @Post('sites/:site/moderation/:id') async decide(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string, @Body() b: { decision: ModerationDecision; text?: string }) {
    return this.p.adminDecide(await this.admin(a), s, id, b.decision, b.text);
  }
  @Post('sites/:site/moderation-recheck') async recheck(@Headers('authorization') a: string, @Param('site') s: string) {
    return this.p.adminRecheckModeration(await this.admin(a), s);
  }
  @Get('sites/:site/members') async members(@Headers('authorization') a: string, @Param('site') s: string, @Query('search') q?: string, @Query('page') page?: string, @Query('status') st?: string) {
    return this.p.adminMembers(await this.admin(a), s, { search: q || undefined, page: Number(page) || 1, status: (st || undefined) as AdminMemberFilter | undefined });
  }
  // Announcement emails. Nothing is sent until an admin presses Start.
  @Get('sites/:site/campaigns') async campaigns(@Headers('authorization') a: string, @Param('site') s: string) { return this.p.adminCampaigns(await this.admin(a), s); }
  @Put('sites/:site/campaigns') async saveCampaign(@Headers('authorization') a: string, @Param('site') s: string, @Body() b: Partial<Campaign> & { notBack?: boolean }) {
    return this.p.adminSaveCampaign(await this.admin(a), s, b ?? {});
  }
  @Get('sites/:site/campaigns/:id/preview') async previewCampaign(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminCampaignPreview(await this.admin(a), s, id);
  }
  @Post('sites/:site/campaigns/:id/test') async testCampaign(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminCampaignTest(await this.admin(a), s, id);
  }
  @Post('sites/:site/campaigns/:id/start') async startCampaign(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminCampaignStart(await this.admin(a), s, id);
  }
  @Post('sites/:site/campaigns/:id/pause') async pauseCampaign(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminCampaignPause(await this.admin(a), s, id);
  }
  @Post('sites/:site/niche-checks') async nicheChecks(@Headers('authorization') a: string, @Param('site') s: string) {
    return this.p.adminRunNicheChecks(await this.admin(a), s);
  }
  // "Missed by WhatBox AI": what admins teach the checks
  @Get('sites/:site/ai-lessons') async lessons(@Headers('authorization') a: string, @Param('site') s: string) { return this.p.adminLessons(await this.admin(a), s); }
  @Post('sites/:site/ai-lessons') async teach(@Headers('authorization') a: string, @Param('site') s: string, @Body() b: TeachInput) {
    return this.p.adminTeach(await this.admin(a), s, b ?? ({} as TeachInput));
  }
  @Patch('sites/:site/ai-lessons/:id') async updateLesson(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string, @Body() b: LessonPatch) {
    return this.p.adminUpdateLesson(await this.admin(a), s, id, b ?? {});
  }
  @Delete('sites/:site/ai-lessons/:id') async deleteLesson(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminDeleteLesson(await this.admin(a), s, id);
  }
  @Post('sites/:site/ai-lessons-scan') async scanLesson(@Headers('authorization') a: string, @Param('site') s: string, @Body() b: { id?: string; pattern?: LessonPattern; apply?: boolean }) {
    return this.p.adminScanLesson(await this.admin(a), s, { id: b?.id, pattern: b?.pattern, apply: b?.apply === true });
  }
  @Get('sites/:site/members/:id') async memberProfile(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminMemberProfile(await this.admin(a), s, id);
  }
  @Patch('sites/:site/members/:id') async memberStatus(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string, @Body() b: { status: MemberStatus; reason?: SuspendReason; notifyContacts?: boolean }) {
    const reason = b.reason === 'scam' || b.reason === 'safety' || b.reason === 'other' ? b.reason : undefined;
    return this.p.adminSetMemberStatus(await this.admin(a), s, id, b.status, { reason, notifyContacts: b.notifyContacts === true });
  }
  @Post('sites/:site/code-sends') async codeSends(@Headers('authorization') a: string, @Param('site') s: string, @Body() b: { address?: unknown }) {
    return this.p.adminCodeSends(await this.admin(a), s, typeof b?.address === 'string' ? b.address.slice(0, 254) : undefined);
  }
  @Get('sites/:site/members/:id/contact') async memberContact(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminMemberContact(await this.admin(a), s, id);
  }
  @Get('sites/:site/members/:id/conversations') async memberConversations(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminMemberConversations(await this.admin(a), s, id);
  }
  @Get('sites/:site/members/:id/likes') async memberLikes(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminMemberLikes(await this.admin(a), s, id);
  }
  @Post('sites/:site/translate') async translate(@Headers('authorization') a: string, @Param('site') s: string, @Body() b: { memberId?: unknown; field?: unknown; messageId?: unknown }) {
    return this.p.adminTranslate(await this.admin(a), s, translateRef(b));
  }
  @Get('sites/:site/members/:id/conversations/:other') async memberConversation(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string, @Param('other') o: string) {
    return this.p.adminMemberConversation(await this.admin(a), s, id, o);
  }
  @Patch('sites/:site/members/:id/tier') async memberTier(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string, @Body() b: { tier: Tier }) {
    return this.p.adminSetMemberTier(await this.admin(a), s, id, b.tier);
  }
  @Post('sites/:site/members/:id/id-check') async memberIdCheck(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string, @Body() b: { action?: string }) {
    const action = b?.action === 'allow_retry' || b?.action === 'revoke' || b?.action === 'restore' ? b.action : undefined;
    if (!action) throw new RuleError('bad_action', 'Unknown action.');
    return this.p.adminIdCheckAction(await this.admin(a), s, id, action);
  }
  // Watch list: an admin's "this one is probably fake" marker. Flag only, members never see it.
  @Put('sites/:site/members/:id/watch') async memberWatch(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string, @Body() b: { reason?: string; note?: string }) {
    return this.p.adminSetWatch(await this.admin(a), s, id, { reason: String(b?.reason ?? '') as WatchReason, ...(typeof b?.note === 'string' ? { note: b.note } : {}) });
  }
  @Delete('sites/:site/members/:id/watch') async memberUnwatch(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminSetWatch(await this.admin(a), s, id, null);
  }
  @Patch('sites/:site/members/:id/about') async memberAbout(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string, @Body() b: { redact?: boolean; text?: string }) {
    return this.p.adminUpdateMemberAbout(await this.admin(a), s, id, b?.redact === true ? { redact: true } : { text: b?.text as string });
  }
  @Delete('sites/:site/members/:id/photos/:photo') async memberPhotoRemove(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string, @Param('photo') ph: string) {
    return this.p.adminRemoveMemberPhoto(await this.admin(a), s, id, ph);
  }
  @Patch('sites/:site/members/:id/basics') async memberBasics(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string, @Body() b: { displayName?: string; birthYear?: number }) {
    return this.p.adminUpdateMemberBasics(await this.admin(a), s, id, {
      ...(typeof b.displayName === 'string' ? { displayName: b.displayName } : {}),
      ...(b.birthYear !== undefined ? { birthYear: Number(b.birthYear) } : {}),
    });
  }
  @Get('sites/:site/pages') async pages(@Headers('authorization') a: string, @Param('site') s: string) { return this.p.adminPages(await this.admin(a), s); }
  @Put('sites/:site/pages/:slug') async savePage(@Headers('authorization') a: string, @Param('site') s: string, @Body() b: ContentPage) {
    return this.p.adminSavePage(await this.admin(a), s, b);
  }
  @Get('sites/:site/events') async events(@Headers('authorization') a: string, @Param('site') s: string) { return this.p.adminEvents(await this.admin(a), s); }
  @Put('sites/:site/events') async saveEvent(@Headers('authorization') a: string, @Param('site') s: string, @Body() b: Partial<SiteEvent>) {
    return this.p.adminSaveEvent(await this.admin(a), s, b);
  }
  @Get('sites/:site/feedback') async feedbackList(@Headers('authorization') a: string, @Param('site') s: string, @Query('status') st?: string) {
    const status = st === 'answered' || st === 'closed' || st === 'all' ? st : 'waiting';
    return this.p.adminFeedbackList(await this.admin(a), s, status);
  }
  @Get('sites/:site/feedback/:id') async feedbackItem(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminFeedback(await this.admin(a), s, id);
  }
  @Post('sites/:site/feedback/:id/reply') async replyFeedback(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string, @Body() b: { body?: string; email?: boolean; close?: boolean }) {
    return this.p.adminFeedbackReply(await this.admin(a), s, id, { body: b?.body, email: b?.email !== false, close: b?.close === true });
  }
  @Patch('sites/:site/feedback/:id') async feedbackStatus(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string, @Body() b: { status: 'open' | 'closed' }) {
    return this.p.adminFeedbackStatus(await this.admin(a), s, id, b?.status);
  }
  @Get('sites/:site/news') async news(@Headers('authorization') a: string, @Param('site') s: string) { return this.p.adminNews(await this.admin(a), s); }
  @Put('sites/:site/news') async saveNews(@Headers('authorization') a: string, @Param('site') s: string, @Body() b: Partial<NewsPost>) {
    return this.p.adminSaveNews(await this.admin(a), s, b);
  }
  @Delete('sites/:site/news/:id') async delNews(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminDeleteNews(await this.admin(a), s, id);
  }
  @Get('sites/:site/groups') async groups(@Headers('authorization') a: string, @Param('site') s: string) { return this.p.adminGroups(await this.admin(a), s); }
  @Put('sites/:site/groups') async saveGroup(@Headers('authorization') a: string, @Param('site') s: string, @Body() b: Partial<Group>) {
    return this.p.adminSaveGroup(await this.admin(a), s, b ?? {});
  }
  // Site logo, app icon and browser-tab icon. Saves at once; the icon sizes are made from it on request.
  @Post('sites/:site/brand/:kind')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  async brand(@Headers('authorization') a: string, @Param('site') s: string, @Param('kind') kind: string, @UploadedFile() file: { buffer: Buffer } | undefined, @Body() b: { clean?: string }) {
    const admin = await this.admin(a);
    if (!BRAND_KINDS.includes(kind as BrandKind)) throw new RuleError('bad_kind', 'Unknown image type.');
    if (!file?.buffer?.length) throw new RuleError('no_file', 'Choose an image to upload.');
    const box = kind === 'logo' ? { width: 1600, height: 800 } : { width: 1024, height: 1024 };
    return this.p.adminSetBrand(admin, s, kind as BrandKind, await makeLogo(file.buffer, b?.clean !== 'false', { box, png: true }));
  }
  @Delete('sites/:site/brand/:kind') async delBrand(@Headers('authorization') a: string, @Param('site') s: string, @Param('kind') kind: string) {
    if (!BRAND_KINDS.includes(kind as BrandKind)) throw new RuleError('bad_kind', 'Unknown image type.');
    return this.p.adminSetBrand(await this.admin(a), s, kind as BrandKind, null);
  }
  @Post('sites/:site/groups/:id/logo')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024, files: 1 } }))
  async groupLogo(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string, @UploadedFile() file: { buffer: Buffer } | undefined, @Body() b: { clean?: string }) {
    const admin = await this.admin(a);
    if (!file?.buffer?.length) throw new RuleError('no_file', 'Choose an image to upload.');
    return this.p.adminSetGroupLogo(admin, s, id, await makeLogo(file.buffer, b?.clean !== 'false'));
  }
  @Delete('sites/:site/groups/:id/logo') async delGroupLogo(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminSetGroupLogo(await this.admin(a), s, id, null);
  }
  @Delete('sites/:site/groups/:id') async delGroup(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminDeleteGroup(await this.admin(a), s, id);
  }
  @Get('sites/:site/groups/:id/members') async groupMembers(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminGroupMembers(await this.admin(a), s, id);
  }
  @Get('sites/:site/groups/:id/posts') async groupPosts(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminGroupPosts(await this.admin(a), s, id);
  }
  @Delete('sites/:site/groups/:id/posts/:post') async groupPostRemove(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string, @Param('post') post: string) {
    return this.p.adminRemoveGroupPost(await this.admin(a), s, id, post);
  }
  @Put('sites/:site/groups/:id/members/:member') async groupRole(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string, @Param('member') m: string, @Body() b: { role?: GroupRole | null }) {
    return this.p.adminSetGroupRole(await this.admin(a), s, id, m, b?.role ?? null);
  }
  @Delete('sites/:site/events/:id') async delEvent(@Headers('authorization') a: string, @Param('site') s: string, @Param('id') id: string) {
    return this.p.adminDeleteEvent(await this.admin(a), s, id);
  }
  @Delete('sites/:site/pages/:slug') async delPage(@Headers('authorization') a: string, @Param('site') s: string, @Param('slug') slug: string) {
    return this.p.adminDeletePage(await this.admin(a), s, slug);
  }
}

export function buildModule(platform: Platform) {
  @Global()
  @Module({
    controllers: [PublicController, EventsController, GroupsController, GeoController, MeController, MembersController, SocialController, WebhookController, IdWebhookController, AdminController],
    providers: [{ provide: PLATFORM, useValue: platform }],
  })
  class AppModule {}
  return AppModule;
}
