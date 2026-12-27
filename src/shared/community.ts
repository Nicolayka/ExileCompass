export const campaignContributionLinks={github:'https://github.com/Nicolayka/ExileCompass/issues/1',discord:'https://discord.gg/9kdv7sntmn'} as const;
export type CampaignContributionTarget=keyof typeof campaignContributionLinks;

export const buildFeedbackLinks = {
  github: 'https://github.com/Nicolayka/ExileCompass/issues',
  discord: campaignContributionLinks.discord,
} as const;
export type BuildFeedbackTarget = keyof typeof buildFeedbackLinks;
