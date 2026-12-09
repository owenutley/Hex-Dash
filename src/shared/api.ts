export type InitResponse = {
  type: 'init';
  postId: string;
  username: string;
  campaignStars: number;
  endlessStreak: number;
};

export type LeaderboardEntry = {
  rank: number;
  username: string;
  score: number;
};

export type LeaderboardResponse = {
  endless: LeaderboardEntry[];
  campaign: LeaderboardEntry[];
  userRank?: {
    endlessRank: number;
    campaignRank: number;
  };
};

export type SubmitScoreRequest = {
  mode: 'endless' | 'campaign';
  score: number;
};

export type SubmitScoreResponse = {
  success: boolean;
  mode: 'endless' | 'campaign';
  score: number;
  rank: number;
};
