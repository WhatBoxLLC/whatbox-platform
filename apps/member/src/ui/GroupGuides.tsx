// How-to guides for groups. The members' guide is for people in a group; the organizer and moderator guide
// is shown only to organizers and moderators, and to site admins in the Owner Admin.
import { GROUP_MOD_NUDGE_DAYS, GROUP_MOD_STEP_DOWN_DAYS } from '@whatbox/core';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Card, H, Txt } from './kit';

type Section = { title: string; points: ReactNode[] };

function Guide({ intro, sections }: { intro: string; sections: Section[] }) {
  return (
    <View style={{ gap: 14 }}>
      <Txt>{intro}</Txt>
      {sections.map((s) => (
        <Card key={s.title} style={{ gap: 8 }}>
          <H size={18} level={2}>{s.title}</H>
          {s.points.map((p, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
              <Txt>•</Txt>
              <Txt style={{ flex: 1 }}>{p}</Txt>
            </View>
          ))}
        </Card>
      ))}
    </View>
  );
}

export function MemberGroupGuide({ siteName }: { siteName: string }) {
  return (
    <Guide
      intro={`Groups are local social groups on ${siteName}, run by volunteer organizers who live in the area. They're for making friends and getting out, not only for dating.`}
      sections={[
        {
          title: 'Finding and joining a group',
          points: [
            'Open Events & Groups, then Groups. Groups near you are listed first.',
            'Open a group and tap Ask to join. Answer the organizer\'s questions, which help them know you\'re a real person nearby.',
            'An organizer or moderator looks at every request. You can take your request back while it\'s waiting.',
            'If a request is declined, you can ask again after 30 days.',
          ],
        },
        {
          title: 'Your privacy',
          points: [
            'Nobody outside the group can see who is in it. The public page shows only the group\'s name, area and description.',
            'Being in a group never shows on your profile.',
            'Group events show only to people in that group. If you turn on "Show events I\'m going to on my profile", a group event is shown only to other members of the same group.',
            'Hide from Dating and Hide from Groups: coming soon. These settings will let you choose where your profile shows.',
          ],
        },
        {
          title: 'Events',
          points: [
            `Events are planned and run by the group's members and moderators, not by ${siteName}.`,
            'Tap Going or Interested. The exact address shows only once you say Going.',
            'Use Open in maps for directions, and Add to calendar to save it to your phone or computer calendar.',
            'Meet in public places, tell a friend where you\'re going, and look out for each other.',
          ],
        },
        {
          title: 'Announcements and group chat',
          points: [
            'Announcements are news from the organizer and moderators, shown on the group page.',
            'Group chat is for everyone in the group to talk. It may need a paid membership, and the group page tells you if it does.',
            'Keep phone numbers, emails and social handles out of chat unless your membership allows it. Free members get two warnings, then chat pauses for 7 days. Message people privately on the site instead.',
            'Be kind. Moderators can remove posts, and members who break the rules can be removed from the group.',
          ],
        },
        {
          title: 'Leaving',
          points: ['Open the group and tap Leave group. You can ask to join again later.'],
        },
      ]}
    />
  );
}

export function OrganizerGroupGuide({ siteName }: { siteName: string }) {
  return (
    <Guide
      intro={`This guide is only for organizers and moderators. You keep the group friendly, safe and active. ${siteName}'s admins can do everything you can, and their decisions come first.`}
      sections={[
        {
          title: 'Who can do what',
          points: [
            `Who decides, from the top: ${siteName}'s owner and admins, then the organizer, then moderators. A lower role can't undo a higher one.`,
            'The organizer runs the group. They choose moderators and set the name, logo, color, website and join questions.',
            'Moderators let people in, post announcements and events, and remove chat posts and members. They can edit the words on the group page.',
            'Only the organizer can remove a moderator. The organizer is changed by the site admin.',
          ],
        },
        {
          title: 'Join requests',
          points: [
            'Open the group and tap Manage group, or Manage group · N waiting when people are waiting.',
            'Join requests shows each person\'s photo, age, city and their answers. Tap Let in or Decline.',
            'Someone who is declined can ask again after 30 days.',
          ],
        },
        {
          title: 'Members and moderators',
          points: [
            'Members & moderators lists everyone in the group. Remove anyone who breaks the rules.',
            'Organizers: tap Make moderator next to a member to add a volunteer, or Make member to step them back.',
            `Stay active. Anything you do as a moderator counts: letting people in, posting, planning events or removing posts. After ${GROUP_MOD_NUDGE_DAYS} days with none, you get a reminder. After ${GROUP_MOD_STEP_DOWN_DAYS} days you go back to being a member, so the group always has active moderators. The organizer never steps down this way.`,
          ],
        },
        {
          title: 'Events and announcements',
          points: [
            'New event: give it a title, date, time, place and details. Only members of the group see it.',
            'The street address is shown only to members who say Going. Pick public places.',
            'Leave phone numbers, emails and social handles out of events and announcements. Members can message you on the site.',
            'If plans change, post an announcement so members know. The site admin can cancel an event for you, and it then shows as cancelled.',
            'Announcement: post news to the whole group. It shows at the top of the group page.',
          ],
        },
        {
          title: 'Chat',
          points: ['Chat shows the latest posts. Remove anything rude, unsafe, off-topic or spammy. Removing a post counts as moderating.'],
        },
        {
          title: 'Group page and look',
          points: [
            'The name, area, summary and description also show on the public group page, so people can find the group in search. Never name members there.',
            'No contact details on the page. The group\'s own website link is fine.',
            'Logo (organizer): a square PNG or JPG, at least 600 × 600 pixels, on a plain white or transparent background works best. A wide image, like a skyline photo, shows as a banner across the top of the group page. We resize it, and can clear a plain background for you. It saves as soon as you pick it, and it is checked like member photos, so no adult images or contact details.',
            'Color (organizer): pick one for the group\'s cards and page.',
          ],
        },
        {
          title: 'Keeping people safe',
          points: [
            'If someone seems fake, pushy or unsafe, remove them and report their profile so the site team can look.',
            'Ask people to meet in public places, and never share someone\'s status, name or photos outside the group.',
          ],
        },
      ]}
    />
  );
}
