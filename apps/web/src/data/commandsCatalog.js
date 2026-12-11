// Auto-generated from apps/bot/src/commands/*/*.js — 100 real Discord slash commands.

export const COMMAND_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'mod', label: 'Moderation' },
  { id: 'music', label: 'Music' },
  { id: 'fun', label: 'Fun & Economy' },
  { id: 'tools', label: 'Tools & Info' },
  { id: 'xp', label: 'XP & Stats' },
  { id: 'server', label: 'Server Setup' },
];

const CATEGORY_BY_NAME = {
  "afk": "tools",
  "announce": "mod",
  "automod": "mod",
  "autoplay": "music",
  "avatar": "tools",
  "badges": "fun",
  "ban": "mod",
  "banner": "tools",
  "birthday": "server",
  "birthdaysettings": "server",
  "channelinfo": "tools",
  "clear": "mod",
  "coinflip": "fun",
  "confess": "tools",
  "credits": "fun",
  "daily": "fun",
  "define": "tools",
  "editsnipe": "mod",
  "filters": "music",
  "firstmessage": "tools",
  "fun": "fun",
  "games": "fun",
  "giveaway": "server",
  "givexp": "xp",
  "help": "tools",
  "info": "tools",
  "invites": "tools",
  "jumbo": "tools",
  "kick": "mod",
  "leaderboard": "xp",
  "leave": "music",
  "levelsettings": "xp",
  "lock": "mod",
  "lockdown": "mod",
  "logging": "server",
  "loop": "music",
  "lyrics": "music",
  "math": "tools",
  "membercount": "xp",
  "move": "mod",
  "note": "mod",
  "nowplaying": "music",
  "pause": "music",
  "pay": "fun",
  "ping": "tools",
  "play": "music",
  "points": "fun",
  "poll": "tools",
  "qr": "tools",
  "queue": "music",
  "rank": "xp",
  "reactionrole": "server",
  "remind": "tools",
  "reminders": "tools",
  "remove": "music",
  "removewarn": "mod",
  "rep": "fun",
  "replay": "music",
  "resetxp": "xp",
  "resume": "music",
  "role": "mod",
  "roleinfo": "tools",
  "roll": "fun",
  "say": "mod",
  "seek": "music",
  "serverinfo": "server",
  "serverstats": "xp",
  "setlevel": "xp",
  "setnick": "mod",
  "setupverification": "server",
  "ship": "fun",
  "shuffle": "music",
  "skip": "music",
  "slots": "fun",
  "slowmode": "mod",
  "snipe": "mod",
  "softban": "mod",
  "stats": "xp",
  "steal": "tools",
  "stop": "music",
  "streak": "fun",
  "suggest": "tools",
  "tag": "tools",
  "ticket": "server",
  "timeout": "mod",
  "tools": "tools",
  "truthordare": "fun",
  "unban": "mod",
  "unlock": "mod",
  "untimeout": "mod",
  "unvmute": "mod",
  "userinfo": "tools",
  "vmute": "mod",
  "volume": "music",
  "warn": "mod",
  "warnings": "mod",
  "welcome": "server",
  "whitelist": "mod",
  "work": "fun",
  "wouldyourather": "fun"
};

export function groupOfCommand(name) {
  return CATEGORY_BY_NAME[name] || 'tools';
}

export const FEATURED_PACKS = [
  {
    name: 'fun',
    label: '/fun',
    summary: '8ball · meme · roast · cat · fox · rate · uwu · reverse',
    description: '21 playful social, animal, and text commands in one slash group.',
  },
  {
    name: 'games',
    label: '/games',
    summary: 'trivia · hangman · blackjack · wordle · tictactoe',
    description: '21 interactive mini-games, puzzles, and wager challenges.',
  },
  {
    name: 'tools',
    label: '/tools',
    summary: 'weather · wiki · crypto · translate · hash',
    description: '19 everyday lookup, conversion, encoding, and timezone utilities.',
  },
  {
    name: 'ticket',
    label: '/ticket',
    summary: 'setup · panel · claim · rename · transcript',
    description: '9 support ticket workflow controls for Discord staff teams.',
  },
];

export const COMMANDS_CATALOG = [
  {
    "name": "afk",
    "description": "Set or clear your AFK status",
    "category": "tools",
    "enabled": true,
    "params": [
      {
        "name": "reason",
        "type": "text",
        "required": false,
        "description": "Why you are AFK"
      }
    ]
  },
  {
    "name": "announce",
    "description": "Send an announcement embed",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "message",
        "type": "text",
        "required": true,
        "description": "Announcement text"
      },
      {
        "name": "channel",
        "type": "channel",
        "required": false,
        "description": "Channel"
      },
      {
        "name": "title",
        "type": "text",
        "required": false,
        "description": "Title"
      },
      {
        "name": "ping",
        "type": "boolean",
        "required": false,
        "description": "Ping @everyone"
      }
    ]
  },
  {
    "name": "automod",
    "description": "Configure AutoMod settings",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "feature",
        "type": "text",
        "required": true,
        "description": "AutoMod feature"
      },
      {
        "name": "action",
        "type": "text",
        "required": true,
        "description": "Action to perform"
      },
      {
        "name": "threshold",
        "type": "integer",
        "required": false,
        "description": "Threshold value"
      }
    ]
  },
  {
    "name": "autoplay",
    "description": "Toggle autoplay to get related song suggestions",
    "category": "music",
    "enabled": true
  },
  {
    "name": "avatar",
    "description": "Display user avatar",
    "category": "tools",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": false,
        "description": "User"
      }
    ]
  },
  {
    "name": "badges",
    "description": "View community badges and social stats",
    "category": "fun",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": false,
        "description": "Member to inspect"
      }
    ]
  },
  {
    "name": "ban",
    "description": "Ban a user temporarily or permanently",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "User to ban"
      },
      {
        "name": "time",
        "type": "text",
        "required": false,
        "description": "Duration (1m, 1h, 1d, 1w, 1mo)"
      },
      {
        "name": "reason",
        "type": "text",
        "required": false,
        "description": "Reason for the ban"
      }
    ]
  },
  {
    "name": "banner",
    "description": "Show a user or server banner",
    "category": "tools",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": false,
        "description": "User (leave empty for server banner)"
      }
    ]
  },
  {
    "name": "birthday",
    "description": "Birthday system — set, view, and celebrate birthdays",
    "category": "server",
    "enabled": true,
    "subs": [
      {
        "name": "set",
        "description": "Set your birthday",
        "params": [
          {
            "name": "month",
            "type": "integer",
            "required": true,
            "description": "Month (1–12)"
          },
          {
            "name": "day",
            "type": "integer",
            "required": true,
            "description": "Day"
          }
        ]
      },
      {
        "name": "view",
        "description": "View someone's birthday",
        "params": [
          {
            "name": "user",
            "type": "user",
            "required": false,
            "description": "Member (defaults to you)"
          }
        ]
      },
      {
        "name": "remove",
        "description": "Remove your birthday from this server",
        "params": []
      },
      {
        "name": "list",
        "description": "List upcoming birthdays in this server",
        "params": []
      }
    ]
  },
  {
    "name": "birthdaysettings",
    "description": "Configure birthday announcements (Admin only)",
    "category": "server",
    "enabled": true,
    "subs": [
      {
        "name": "view",
        "description": "Show current birthday settings",
        "params": []
      },
      {
        "name": "channel",
        "description": "Set the channel for birthday announcements",
        "params": [
          {
            "name": "channel",
            "type": "channel",
            "required": true,
            "description": "Birthday announcement channel"
          }
        ]
      },
      {
        "name": "role",
        "description": "Set a role to temporarily give members on their birthday",
        "params": [
          {
            "name": "role",
            "type": "role",
            "required": true,
            "description": "Birthday role (given for 24 hours)"
          }
        ]
      },
      {
        "name": "message",
        "description": "Customize the birthday message",
        "params": [
          {
            "name": "text",
            "type": "text",
            "required": false,
            "description": "Use {user} for mention, {name} for username. Leave blank to reset to default."
          }
        ]
      },
      {
        "name": "disable",
        "description": "Disable birthday announcements",
        "params": []
      }
    ]
  },
  {
    "name": "channelinfo",
    "description": "Show details about a channel",
    "category": "tools",
    "enabled": true,
    "params": [
      {
        "name": "channel",
        "type": "channel",
        "required": false,
        "description": "Channel (default: this one)"
      }
    ]
  },
  {
    "name": "clear",
    "description": "Delete messages",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "amount",
        "type": "integer",
        "required": true,
        "description": "Number of messages"
      },
      {
        "name": "target",
        "type": "text",
        "required": false,
        "description": "Filter: \"bots\" or @user"
      }
    ]
  },
  {
    "name": "coinflip",
    "description": "Flip a coin!",
    "category": "fun",
    "enabled": true
  },
  {
    "name": "confess",
    "description": "Share an anonymous confession",
    "category": "tools",
    "enabled": true,
    "params": [
      {
        "name": "message",
        "type": "text",
        "required": true,
        "description": "Your anonymous confession"
      }
    ]
  },
  {
    "name": "credits",
    "description": "View or manage credits",
    "category": "fun",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": false,
        "description": "User"
      },
      {
        "name": "amount",
        "type": "integer",
        "required": false,
        "description": "Amount (mod only)"
      },
      {
        "name": "reason",
        "type": "text",
        "required": false,
        "description": "Reason"
      }
    ]
  },
  {
    "name": "daily",
    "description": "Post the daily community question",
    "category": "fun",
    "enabled": true
  },
  {
    "name": "define",
    "description": "Look up a word in the dictionary",
    "category": "tools",
    "enabled": true,
    "params": [
      {
        "name": "word",
        "type": "text",
        "required": true,
        "description": "Word to define"
      }
    ]
  },
  {
    "name": "editsnipe",
    "description": "Show the last edited message in this channel",
    "category": "mod",
    "enabled": true
  },
  {
    "name": "filters",
    "description": "Apply audio filters",
    "category": "music",
    "enabled": true,
    "params": [
      {
        "name": "filter",
        "type": "text",
        "required": true,
        "description": "Filter to toggle"
      }
    ]
  },
  {
    "name": "firstmessage",
    "description": "Jump to the first message in this channel",
    "category": "tools",
    "enabled": true
  },
  {
    "name": "fun",
    "description": "Fun commands, animals, memes and text toys",
    "category": "fun",
    "enabled": true,
    "subs": [
      {
        "name": "8ball",
        "description": "Ask the magic 8-ball",
        "params": [
          {
            "name": "question",
            "type": "text",
            "required": true,
            "description": "Your question"
          }
        ]
      },
      {
        "name": "choose",
        "description": "Pick one option at random",
        "params": [
          {
            "name": "options",
            "type": "text",
            "required": true,
            "description": "Separate with |"
          }
        ]
      },
      {
        "name": "rps",
        "description": "Rock-paper-scissors",
        "params": [
          {
            "name": "move",
            "type": "text",
            "required": true,
            "description": "Your move"
          }
        ]
      },
      {
        "name": "joke",
        "description": "Tell a joke",
        "params": []
      },
      {
        "name": "fact",
        "description": "Random fun fact",
        "params": []
      },
      {
        "name": "cat",
        "description": "Random cat picture",
        "params": []
      },
      {
        "name": "dog",
        "description": "Random dog picture",
        "params": []
      },
      {
        "name": "fox",
        "description": "Random fox picture",
        "params": []
      },
      {
        "name": "duck",
        "description": "Random duck picture",
        "params": []
      },
      {
        "name": "panda",
        "description": "Random panda picture",
        "params": []
      },
      {
        "name": "meme",
        "description": "Random meme",
        "params": []
      },
      {
        "name": "compliment",
        "description": "Get a compliment",
        "params": [
          {
            "name": "user",
            "type": "user",
            "required": false,
            "description": "Who to compliment"
          }
        ]
      },
      {
        "name": "roast",
        "description": "A playful roast (PG)",
        "params": [
          {
            "name": "user",
            "type": "user",
            "required": false,
            "description": "Who to roast"
          }
        ]
      },
      {
        "name": "reverse",
        "description": "Reverse some text",
        "params": [
          {
            "name": "text",
            "type": "text",
            "required": true,
            "description": "Text to reverse"
          }
        ]
      },
      {
        "name": "mock",
        "description": "sPoNgEbOb-case some text",
        "params": [
          {
            "name": "text",
            "type": "text",
            "required": true,
            "description": "Text to mock"
          }
        ]
      },
      {
        "name": "clap",
        "description": "Add 👏 between words",
        "params": [
          {
            "name": "text",
            "type": "text",
            "required": true,
            "description": "Text"
          }
        ]
      },
      {
        "name": "rate",
        "description": "Rate something from 0 to 100",
        "params": [
          {
            "name": "thing",
            "type": "text",
            "required": true,
            "description": "What to rate"
          }
        ]
      },
      {
        "name": "quote",
        "description": "A short quote",
        "params": []
      },
      {
        "name": "advice",
        "description": "A piece of advice",
        "params": []
      },
      {
        "name": "number",
        "description": "A random number fact",
        "params": []
      },
      {
        "name": "color",
        "description": "Preview a hex color",
        "params": [
          {
            "name": "hex",
            "type": "text",
            "required": true,
            "description": "#00fbff or 00fbff"
          }
        ]
      }
    ]
  },
  {
    "name": "games",
    "description": "Mini-games: trivia, hangman, blackjack, wordle and more",
    "category": "fun",
    "enabled": true,
    "subs": [
      {
        "name": "trivia",
        "description": "Multiple-choice trivia",
        "params": []
      },
      {
        "name": "hangman",
        "description": "Guess the word",
        "params": [
          {
            "name": "letter",
            "type": "text",
            "required": false,
            "description": "Guess a letter"
          }
        ]
      },
      {
        "name": "guess",
        "description": "Guess the number 1–100",
        "params": [
          {
            "name": "number",
            "type": "integer",
            "required": false,
            "description": "Your guess"
          }
        ]
      },
      {
        "name": "blackjack",
        "description": "Play blackjack vs the dealer",
        "params": []
      },
      {
        "name": "minesweeper",
        "description": "A spoiler minesweeper grid",
        "params": []
      },
      {
        "name": "riddle",
        "description": "A riddle",
        "params": [
          {
            "name": "answer",
            "type": "text",
            "required": false,
            "description": "Your answer"
          }
        ]
      },
      {
        "name": "scramble",
        "description": "Unscramble the word",
        "params": [
          {
            "name": "word",
            "type": "text",
            "required": false,
            "description": "Your guess"
          }
        ]
      },
      {
        "name": "wordle",
        "description": "Guess the 5-letter word",
        "params": [
          {
            "name": "guess",
            "type": "text",
            "required": false,
            "description": "5-letter guess"
          }
        ]
      },
      {
        "name": "tictactoe",
        "description": "Tic-tac-toe vs the bot",
        "params": []
      },
      {
        "name": "roulette",
        "description": "Spin a European roulette wheel",
        "params": [
          {
            "name": "bet",
            "type": "text",
            "required": false,
            "description": "red, black, even, odd, or 0–36"
          }
        ]
      },
      {
        "name": "higherlower",
        "description": "Higher or lower?",
        "params": [
          {
            "name": "call",
            "type": "text",
            "required": false,
            "description": "Your call"
          }
        ]
      },
      {
        "name": "emoji",
        "description": "Guess the title from emoji",
        "params": [
          {
            "name": "answer",
            "type": "text",
            "required": false,
            "description": "Your guess"
          }
        ]
      },
      {
        "name": "flag",
        "description": "Guess the country",
        "params": [
          {
            "name": "answer",
            "type": "text",
            "required": false,
            "description": "Country name"
          }
        ]
      },
      {
        "name": "capital",
        "description": "Guess the capital city",
        "params": [
          {
            "name": "answer",
            "type": "text",
            "required": false,
            "description": "Capital"
          }
        ]
      },
      {
        "name": "sudoku",
        "description": "A mini 4×4 sudoku",
        "params": []
      },
      {
        "name": "reaction",
        "description": "How fast can you click?",
        "params": []
      },
      {
        "name": "anagram",
        "description": "Find an anagram of a word",
        "params": [
          {
            "name": "word",
            "type": "text",
            "required": true,
            "description": "Word"
          }
        ]
      },
      {
        "name": "memory",
        "description": "Memorize the sequence",
        "params": [
          {
            "name": "recall",
            "type": "text",
            "required": false,
            "description": "Type the sequence if one is active"
          }
        ]
      },
      {
        "name": "mathduel",
        "description": "Solve a quick mental-math problem",
        "params": [
          {
            "name": "answer",
            "type": "integer",
            "required": false,
            "description": "Your answer"
          }
        ]
      },
      {
        "name": "rps",
        "description": "Rock-paper-scissors vs the bot",
        "params": [
          {
            "name": "move",
            "type": "text",
            "required": true,
            "description": "Your move"
          }
        ]
      },
      {
        "name": "dice",
        "description": "Roll dice",
        "params": [
          {
            "name": "sides",
            "type": "integer",
            "required": false,
            "description": "Sides"
          },
          {
            "name": "count",
            "type": "integer",
            "required": false,
            "description": "How many"
          }
        ]
      }
    ]
  },
  {
    "name": "giveaway",
    "description": "Manage giveaways",
    "category": "server",
    "enabled": true,
    "subs": [
      {
        "name": "start",
        "description": "Start a giveaway",
        "params": [
          {
            "name": "prize",
            "type": "text",
            "required": true,
            "description": "Prize"
          },
          {
            "name": "duration",
            "type": "text",
            "required": true,
            "description": "Duration (1m, 1h, 1d, 1w)"
          },
          {
            "name": "winners",
            "type": "integer",
            "required": false,
            "description": "Number of winners"
          },
          {
            "name": "description",
            "type": "text",
            "required": false,
            "description": "Additional giveaway details"
          },
          {
            "name": "channel",
            "type": "channel",
            "required": false,
            "description": "Channel where the giveaway should be posted"
          },
          {
            "name": "required_role",
            "type": "role",
            "required": false,
            "description": "Role required to enter"
          },
          {
            "name": "color",
            "type": "text",
            "required": false,
            "description": "Embed color in hex format, for example #FF69B4"
          },
          {
            "name": "dm_winners",
            "type": "boolean",
            "required": false,
            "description": "Send winners a direct message"
          }
        ]
      },
      {
        "name": "end",
        "description": "End a giveaway immediately",
        "params": [
          {
            "name": "message_id",
            "type": "text",
            "required": true,
            "description": "Giveaway message ID"
          }
        ]
      },
      {
        "name": "reroll",
        "description": "Choose another winner",
        "params": [
          {
            "name": "message_id",
            "type": "text",
            "required": true,
            "description": "Giveaway message ID"
          }
        ]
      },
      {
        "name": "info",
        "description": "Show giveaway details",
        "params": [
          {
            "name": "message_id",
            "type": "text",
            "required": true,
            "description": "Giveaway message ID"
          }
        ]
      },
      {
        "name": "delete",
        "description": "Delete a giveaway and its message",
        "params": [
          {
            "name": "message_id",
            "type": "text",
            "required": true,
            "description": "Giveaway message ID"
          }
        ]
      },
      {
        "name": "list",
        "description": "List active giveaways",
        "params": []
      }
    ]
  },
  {
    "name": "givexp",
    "description": "Give or remove XP from a member (Admin only)",
    "category": "xp",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "Target member"
      },
      {
        "name": "amount",
        "type": "integer",
        "required": true,
        "description": "XP to give (use negative to remove)"
      }
    ]
  },
  {
    "name": "help",
    "description": "Explore EB Bot’s power — commands and utilities",
    "category": "tools",
    "enabled": true
  },
  {
    "name": "info",
    "description": "Display bot information",
    "category": "tools",
    "enabled": true
  },
  {
    "name": "invites",
    "description": "Show invite stats for a member",
    "category": "tools",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": false,
        "description": "Member (default: you)"
      }
    ]
  },
  {
    "name": "jumbo",
    "description": "Enlarge a custom emoji",
    "category": "tools",
    "enabled": true,
    "params": [
      {
        "name": "emoji",
        "type": "text",
        "required": true,
        "description": "Custom emoji"
      }
    ]
  },
  {
    "name": "kick",
    "description": "Kick a user from the server",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "User to kick"
      },
      {
        "name": "reason",
        "type": "text",
        "required": false,
        "description": "Reason"
      }
    ]
  },
  {
    "name": "leaderboard",
    "description": "View server leaderboard",
    "category": "xp",
    "enabled": true,
    "params": [
      {
        "name": "type",
        "type": "text",
        "required": false,
        "description": "Type"
      }
    ]
  },
  {
    "name": "leave",
    "description": "Disconnect the bot from the voice channel",
    "category": "music",
    "enabled": true
  },
  {
    "name": "levelsettings",
    "description": "Configure the XP leveling system (Admin only)",
    "category": "xp",
    "enabled": true,
    "groups": [
      {
        "name": "announce",
        "description": "Level-up announcement settings",
        "subs": [
          {
            "name": "channel",
            "description": "Set the channel where level-up messages are sent",
            "params": [
              {
                "name": "channel",
                "type": "channel",
                "required": true,
                "description": "Announcement channel"
              }
            ]
          },
          {
            "name": "disable",
            "description": "Disable level-up announcements entirely",
            "params": []
          },
          {
            "name": "here",
            "description": "Send level-up announcements in the same channel as the message",
            "params": []
          }
        ]
      },
      {
        "name": "multiplier",
        "description": "XP multiplier settings",
        "subs": [
          {
            "name": "global",
            "description": "Set the global XP multiplier for the whole server",
            "params": [
              {
                "name": "value",
                "type": "number",
                "required": true,
                "description": "Multiplier (0.1 – 10.0)"
              }
            ]
          },
          {
            "name": "role",
            "description": "Set an XP multiplier for a specific role",
            "params": [
              {
                "name": "role",
                "type": "role",
                "required": true,
                "description": "Target role"
              },
              {
                "name": "value",
                "type": "number",
                "required": true,
                "description": "Multiplier (0.1 – 10.0, set to 1 to remove)"
              }
            ]
          }
        ]
      },
      {
        "name": "ignore",
        "description": "Channels where XP is not earned",
        "subs": [
          {
            "name": "add",
            "description": "Stop earning XP in a channel",
            "params": [
              {
                "name": "channel",
                "type": "channel",
                "required": true,
                "description": "Channel to ignore"
              }
            ]
          },
          {
            "name": "remove",
            "description": "Re-enable XP in a channel",
            "params": [
              {
                "name": "channel",
                "type": "channel",
                "required": true,
                "description": "Channel to unignore"
              }
            ]
          },
          {
            "name": "list",
            "description": "List all ignored channels",
            "params": []
          }
        ]
      }
    ],
    "subs": [
      {
        "name": "view",
        "description": "Show all current leveling settings",
        "params": []
      }
    ]
  },
  {
    "name": "lock",
    "description": "Lock the current channel",
    "category": "mod",
    "enabled": true
  },
  {
    "name": "lockdown",
    "description": "Lock or unlock every text channel",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "action",
        "type": "text",
        "required": true,
        "description": "Lock or unlock"
      },
      {
        "name": "reason",
        "type": "text",
        "required": false,
        "description": "Reason"
      }
    ]
  },
  {
    "name": "logging",
    "description": "Configure granular logging",
    "category": "server",
    "enabled": true,
    "subs": [
      {
        "name": "setup",
        "description": "Link a log type to a channel",
        "params": [
          {
            "name": "type",
            "type": "text",
            "required": true,
            "description": "Log type"
          },
          {
            "name": "channel",
            "type": "channel",
            "required": true,
            "description": "Target log channel"
          }
        ]
      },
      {
        "name": "disable",
        "description": "Stop logging for a specific type",
        "params": [
          {
            "name": "type",
            "type": "text",
            "required": true,
            "description": "Type to disable"
          }
        ]
      },
      {
        "name": "status",
        "description": "View current log channel configuration",
        "params": []
      },
      {
        "name": "setup-standard",
        "description": "Automatically create and link standard logging channels",
        "params": []
      }
    ]
  },
  {
    "name": "loop",
    "description": "Set loop mode",
    "category": "music",
    "enabled": true,
    "params": [
      {
        "name": "mode",
        "type": "integer",
        "required": true,
        "description": "Loop mode"
      }
    ]
  },
  {
    "name": "lyrics",
    "description": "Get lyrics for a song",
    "category": "music",
    "enabled": true,
    "params": [
      {
        "name": "query",
        "type": "text",
        "required": false,
        "description": "Song name"
      }
    ]
  },
  {
    "name": "math",
    "description": "Evaluate a math expression",
    "category": "tools",
    "enabled": true,
    "params": [
      {
        "name": "expression",
        "type": "text",
        "required": true,
        "description": "e.g. (12+8)*3 or 2^8"
      }
    ]
  },
  {
    "name": "membercount",
    "description": "Show total members, humans, and bots in the server",
    "category": "xp",
    "enabled": true
  },
  {
    "name": "move",
    "description": "Move a member to another voice channel",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "Member"
      },
      {
        "name": "channel",
        "type": "channel",
        "required": true,
        "description": "Voice channel"
      }
    ]
  },
  {
    "name": "note",
    "description": "Staff notes on a member",
    "category": "mod",
    "enabled": true,
    "subs": [
      {
        "name": "add",
        "description": "Add a note",
        "params": [
          {
            "name": "user",
            "type": "user",
            "required": true,
            "description": "Member"
          },
          {
            "name": "text",
            "type": "text",
            "required": true,
            "description": "Note"
          }
        ]
      },
      {
        "name": "list",
        "description": "List notes",
        "params": [
          {
            "name": "user",
            "type": "user",
            "required": true,
            "description": "Member"
          }
        ]
      },
      {
        "name": "remove",
        "description": "Delete one note by number",
        "params": [
          {
            "name": "user",
            "type": "user",
            "required": true,
            "description": "Member"
          },
          {
            "name": "index",
            "type": "integer",
            "required": true,
            "description": "Note number from /note list"
          }
        ]
      },
      {
        "name": "clear",
        "description": "Clear all notes",
        "params": [
          {
            "name": "user",
            "type": "user",
            "required": true,
            "description": "Member"
          }
        ]
      }
    ]
  },
  {
    "name": "nowplaying",
    "description": "View details of the current song",
    "category": "music",
    "enabled": true
  },
  {
    "name": "pause",
    "description": "Pause the current song",
    "category": "music",
    "enabled": true
  },
  {
    "name": "pay",
    "description": "Send points to another member",
    "category": "fun",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "Recipient"
      },
      {
        "name": "amount",
        "type": "integer",
        "required": true,
        "description": "Amount"
      }
    ]
  },
  {
    "name": "ping",
    "description": "Check bot and API latency",
    "category": "tools",
    "enabled": true
  },
  {
    "name": "play",
    "description": "Play a song or playlist",
    "category": "music",
    "enabled": true,
    "params": [
      {
        "name": "query",
        "type": "text",
        "required": true,
        "description": "Song name or URL"
      }
    ]
  },
  {
    "name": "points",
    "description": "View or manage points",
    "category": "fun",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "User"
      },
      {
        "name": "value",
        "type": "text",
        "required": false,
        "description": "+10, -5, or reset (mod only)"
      }
    ]
  },
  {
    "name": "poll",
    "description": "Create a poll",
    "category": "tools",
    "enabled": true,
    "params": [
      {
        "name": "question",
        "type": "text",
        "required": true,
        "description": "Question"
      },
      {
        "name": "options",
        "type": "text",
        "required": false,
        "description": "Options (separated by |)"
      },
      {
        "name": "minutes",
        "type": "integer",
        "required": false,
        "description": "Auto-close after N minutes"
      }
    ]
  },
  {
    "name": "qr",
    "description": "Generate a QR code for text or a URL",
    "category": "tools",
    "enabled": true,
    "params": [
      {
        "name": "text",
        "type": "text",
        "required": true,
        "description": "The text or URL to encode"
      }
    ]
  },
  {
    "name": "queue",
    "description": "View the current music queue",
    "category": "music",
    "enabled": true
  },
  {
    "name": "rank",
    "description": "View your XP rank card or another member's",
    "category": "xp",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": false,
        "description": "Member to check (defaults to you)"
      }
    ]
  },
  {
    "name": "reactionrole",
    "description": "Manage reaction roles",
    "category": "server",
    "enabled": true,
    "subs": [
      {
        "name": "setup",
        "description": "Set up a reaction role",
        "params": [
          {
            "name": "message_id",
            "type": "text",
            "required": true,
            "description": "Message ID"
          },
          {
            "name": "emoji",
            "type": "text",
            "required": true,
            "description": "Emoji"
          },
          {
            "name": "role",
            "type": "role",
            "required": true,
            "description": "Role"
          },
          {
            "name": "mode",
            "type": "text",
            "required": false,
            "description": "Mode"
          }
        ]
      },
      {
        "name": "remove",
        "description": "Remove a reaction role",
        "params": [
          {
            "name": "message_id",
            "type": "text",
            "required": true,
            "description": "Message ID"
          },
          {
            "name": "emoji",
            "type": "text",
            "required": true,
            "description": "Emoji"
          }
        ]
      },
      {
        "name": "list",
        "description": "List all reaction roles",
        "params": []
      }
    ]
  },
  {
    "name": "remind",
    "description": "Set a reminder",
    "category": "tools",
    "enabled": true,
    "params": [
      {
        "name": "time",
        "type": "text",
        "required": true,
        "description": "Time (1h, 1d, etc.)"
      },
      {
        "name": "reason",
        "type": "text",
        "required": true,
        "description": "What to remind you about"
      }
    ]
  },
  {
    "name": "reminders",
    "description": "List or cancel your reminders",
    "category": "tools",
    "enabled": true,
    "subs": [
      {
        "name": "list",
        "description": "List your reminders",
        "params": []
      },
      {
        "name": "cancel",
        "description": "Cancel a reminder",
        "params": [
          {
            "name": "index",
            "type": "integer",
            "required": true,
            "description": "Number from /reminders list"
          }
        ]
      }
    ]
  },
  {
    "name": "remove",
    "description": "Remove a track from the queue",
    "category": "music",
    "enabled": true,
    "params": [
      {
        "name": "position",
        "type": "integer",
        "required": true,
        "description": "Queue position (1 = next song)"
      }
    ]
  },
  {
    "name": "removewarn",
    "description": "Delete one warning or all warnings for a user",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "User whose warnings to delete"
      },
      {
        "name": "id",
        "type": "text",
        "required": false,
        "description": "Warning ID or number (omit to delete all)"
      }
    ]
  },
  {
    "name": "rep",
    "description": "Give reputation to a user",
    "category": "fun",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "User"
      }
    ]
  },
  {
    "name": "replay",
    "description": "Restart the current track",
    "category": "music",
    "enabled": true
  },
  {
    "name": "resetxp",
    "description": "Reset a member's XP and level to zero (Admin only)",
    "category": "xp",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "Member to reset"
      }
    ]
  },
  {
    "name": "resume",
    "description": "Resume the current song",
    "category": "music",
    "enabled": true
  },
  {
    "name": "role",
    "description": "Add or remove a role from a member",
    "category": "mod",
    "enabled": true,
    "subs": [
      {
        "name": "add",
        "description": "Give a role",
        "params": [
          {
            "name": "user",
            "type": "user",
            "required": true,
            "description": "Member"
          },
          {
            "name": "role",
            "type": "role",
            "required": true,
            "description": "Role"
          }
        ]
      },
      {
        "name": "remove",
        "description": "Take a role",
        "params": [
          {
            "name": "user",
            "type": "user",
            "required": true,
            "description": "Member"
          },
          {
            "name": "role",
            "type": "role",
            "required": true,
            "description": "Role"
          }
        ]
      }
    ]
  },
  {
    "name": "roleinfo",
    "description": "Show details about a role",
    "category": "tools",
    "enabled": true,
    "params": [
      {
        "name": "role",
        "type": "role",
        "required": true,
        "description": "Role"
      }
    ]
  },
  {
    "name": "roll",
    "description": "Roll a die!",
    "category": "fun",
    "enabled": true,
    "params": [
      {
        "name": "sides",
        "type": "integer",
        "required": false,
        "description": "Number of sides (default 6)"
      }
    ]
  },
  {
    "name": "say",
    "description": "Make the bot say something",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "text",
        "type": "text",
        "required": true,
        "description": "What to say"
      },
      {
        "name": "channel",
        "type": "channel",
        "required": false,
        "description": "Channel"
      }
    ]
  },
  {
    "name": "seek",
    "description": "Jump to a timestamp in the current track",
    "category": "music",
    "enabled": true,
    "params": [
      {
        "name": "time",
        "type": "text",
        "required": true,
        "description": "e.g. 1:30 or 90"
      }
    ]
  },
  {
    "name": "serverinfo",
    "description": "Display server information",
    "category": "server",
    "enabled": true
  },
  {
    "name": "serverstats",
    "description": "View server-wide statistics",
    "category": "xp",
    "enabled": true
  },
  {
    "name": "setlevel",
    "description": "Set a member's level directly (Admin only)",
    "category": "xp",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "Member to adjust"
      },
      {
        "name": "level",
        "type": "integer",
        "required": true,
        "description": "Target level (1–500)"
      }
    ]
  },
  {
    "name": "setnick",
    "description": "Change a user's nickname",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "User"
      },
      {
        "name": "nick",
        "type": "text",
        "required": false,
        "description": "New nickname (empty to reset)"
      }
    ]
  },
  {
    "name": "setupverification",
    "description": "Setup a verification system for your server",
    "category": "server",
    "enabled": true,
    "params": [
      {
        "name": "channel",
        "type": "channel",
        "required": true,
        "description": "The channel to send the verification message in"
      },
      {
        "name": "role",
        "type": "role",
        "required": true,
        "description": "The role to give to verified users"
      },
      {
        "name": "title",
        "type": "text",
        "required": false,
        "description": "Title of the verification embed"
      },
      {
        "name": "description",
        "type": "text",
        "required": false,
        "description": "Description of the verification embed"
      },
      {
        "name": "button_label",
        "type": "text",
        "required": false,
        "description": "Label for the verification button"
      }
    ]
  },
  {
    "name": "ship",
    "description": "Calculate the compatibility between two members",
    "category": "fun",
    "enabled": true,
    "params": [
      {
        "name": "first",
        "type": "user",
        "required": true,
        "description": "First member"
      },
      {
        "name": "second",
        "type": "user",
        "required": true,
        "description": "Second member"
      }
    ]
  },
  {
    "name": "shuffle",
    "description": "Shuffle the queue",
    "category": "music",
    "enabled": true
  },
  {
    "name": "skip",
    "description": "Skip the current song",
    "category": "music",
    "enabled": true
  },
  {
    "name": "slots",
    "description": "Spin the slot machine",
    "category": "fun",
    "enabled": true,
    "params": [
      {
        "name": "bet",
        "type": "integer",
        "required": true,
        "description": "Points to bet"
      }
    ]
  },
  {
    "name": "slowmode",
    "description": "Set the slowmode for the current channel",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "seconds",
        "type": "integer",
        "required": true,
        "description": "Slowmode duration in seconds (0 to disable)"
      }
    ]
  },
  {
    "name": "snipe",
    "description": "Show the last deleted message in this channel",
    "category": "mod",
    "enabled": true
  },
  {
    "name": "softban",
    "description": "Ban then immediately unban to delete recent messages",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "User"
      },
      {
        "name": "reason",
        "type": "text",
        "required": false,
        "description": "Reason"
      }
    ]
  },
  {
    "name": "stats",
    "description": "View user statistics",
    "category": "xp",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": false,
        "description": "User"
      }
    ]
  },
  {
    "name": "steal",
    "description": "Add a custom emoji to this server",
    "category": "tools",
    "enabled": true,
    "params": [
      {
        "name": "emoji",
        "type": "text",
        "required": true,
        "description": "Custom emoji to steal"
      },
      {
        "name": "name",
        "type": "text",
        "required": false,
        "description": "Name on this server"
      }
    ]
  },
  {
    "name": "stop",
    "description": "Stop music and clear queue",
    "category": "music",
    "enabled": true
  },
  {
    "name": "streak",
    "description": "Claim your daily community streak",
    "category": "fun",
    "enabled": true
  },
  {
    "name": "suggest",
    "description": "Share and manage community suggestions",
    "category": "tools",
    "enabled": true,
    "subs": [
      {
        "name": "create",
        "description": "Submit a suggestion",
        "params": [
          {
            "name": "message",
            "type": "text",
            "required": true,
            "description": "Your suggestion"
          },
          {
            "name": "anonymous",
            "type": "boolean",
            "required": false,
            "description": "Hide your username"
          }
        ]
      },
      {
        "name": "list",
        "description": "Show pending suggestions",
        "params": []
      },
      {
        "name": "approve",
        "description": "Approve a suggestion",
        "params": [
          {
            "name": "id",
            "type": "text",
            "required": true,
            "description": "Suggestion ID"
          },
          {
            "name": "note",
            "type": "text",
            "required": false,
            "description": "Staff note"
          }
        ]
      },
      {
        "name": "deny",
        "description": "Deny a suggestion",
        "params": [
          {
            "name": "id",
            "type": "text",
            "required": true,
            "description": "Suggestion ID"
          },
          {
            "name": "note",
            "type": "text",
            "required": false,
            "description": "Staff note"
          }
        ]
      }
    ]
  },
  {
    "name": "tag",
    "description": "Custom server tags",
    "category": "tools",
    "enabled": true,
    "subs": [
      {
        "name": "get",
        "description": "Show a tag",
        "params": [
          {
            "name": "name",
            "type": "text",
            "required": true,
            "description": "Tag name"
          }
        ]
      },
      {
        "name": "set",
        "description": "Create or update a tag",
        "params": [
          {
            "name": "name",
            "type": "text",
            "required": true,
            "description": "Tag name"
          },
          {
            "name": "content",
            "type": "text",
            "required": true,
            "description": "Tag content"
          }
        ]
      },
      {
        "name": "delete",
        "description": "Delete a tag",
        "params": [
          {
            "name": "name",
            "type": "text",
            "required": true,
            "description": "Tag name"
          }
        ]
      },
      {
        "name": "list",
        "description": "List all tags",
        "params": []
      }
    ]
  },
  {
    "name": "ticket",
    "description": "Manage support tickets",
    "category": "server",
    "enabled": true,
    "subs": [
      {
        "name": "setup",
        "description": "Configure the ticket system",
        "params": [
          {
            "name": "category",
            "type": "channel",
            "required": true,
            "description": "Category to create tickets in"
          },
          {
            "name": "log_channel",
            "type": "channel",
            "required": false,
            "description": "Log channel"
          },
          {
            "name": "support_role",
            "type": "role",
            "required": false,
            "description": "Support role"
          }
        ]
      },
      {
        "name": "panel",
        "description": "Create a ticket panel",
        "params": []
      },
      {
        "name": "close",
        "description": "Close the current ticket",
        "params": []
      },
      {
        "name": "add",
        "description": "Add a user to the current ticket",
        "params": [
          {
            "name": "user",
            "type": "user",
            "required": true,
            "description": "User to add"
          }
        ]
      },
      {
        "name": "remove",
        "description": "Remove a user from the current ticket",
        "params": [
          {
            "name": "user",
            "type": "user",
            "required": true,
            "description": "User to remove"
          }
        ]
      },
      {
        "name": "claim",
        "description": "Claim the current ticket",
        "params": []
      },
      {
        "name": "rename",
        "description": "Rename the current ticket",
        "params": [
          {
            "name": "name",
            "type": "text",
            "required": true,
            "description": "New name (without ticket-)"
          }
        ]
      },
      {
        "name": "list",
        "description": "List open tickets",
        "params": []
      },
      {
        "name": "transcript",
        "description": "Post a transcript of this ticket",
        "params": []
      }
    ]
  },
  {
    "name": "timeout",
    "description": "Timeout a user",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "User to timeout"
      },
      {
        "name": "time",
        "type": "text",
        "required": true,
        "description": "Duration (1m, 1h, 1d, 1w)"
      },
      {
        "name": "reason",
        "type": "text",
        "required": false,
        "description": "Reason"
      }
    ]
  },
  {
    "name": "tools",
    "description": "Encode, weather, wiki, crypto and more",
    "category": "tools",
    "enabled": true,
    "subs": [
      {
        "name": "encode",
        "description": "Base64 encode",
        "params": [
          {
            "name": "text",
            "type": "text",
            "required": true,
            "description": "Text"
          }
        ]
      },
      {
        "name": "decode",
        "description": "Base64 decode",
        "params": [
          {
            "name": "text",
            "type": "text",
            "required": true,
            "description": "Base64"
          }
        ]
      },
      {
        "name": "hash",
        "description": "Hash text",
        "params": [
          {
            "name": "text",
            "type": "text",
            "required": true,
            "description": "Text"
          },
          {
            "name": "algo",
            "type": "text",
            "required": false,
            "description": "sha256, sha1, md5"
          }
        ]
      },
      {
        "name": "uuid",
        "description": "New UUID",
        "params": []
      },
      {
        "name": "timestamp",
        "description": "Discord timestamp",
        "params": [
          {
            "name": "when",
            "type": "text",
            "required": true,
            "description": "now, unix or ISO"
          }
        ]
      },
      {
        "name": "password",
        "description": "Random password",
        "params": [
          {
            "name": "length",
            "type": "integer",
            "required": false,
            "description": "8-64"
          }
        ]
      },
      {
        "name": "morse",
        "description": "Text to Morse",
        "params": [
          {
            "name": "text",
            "type": "text",
            "required": true,
            "description": "Text or Morse"
          },
          {
            "name": "mode",
            "type": "text",
            "required": false,
            "description": "to or from"
          }
        ]
      },
      {
        "name": "random",
        "description": "Random integer",
        "params": [
          {
            "name": "min",
            "type": "integer",
            "required": false,
            "description": "Min"
          },
          {
            "name": "max",
            "type": "integer",
            "required": false,
            "description": "Max"
          }
        ]
      },
      {
        "name": "unit",
        "description": "Convert units",
        "params": [
          {
            "name": "value",
            "type": "number",
            "required": true,
            "description": "Value"
          },
          {
            "name": "from",
            "type": "text",
            "required": true,
            "description": "km mi m ft kg lb c f k"
          },
          {
            "name": "to",
            "type": "text",
            "required": true,
            "description": "km mi m ft kg lb c f k"
          }
        ]
      },
      {
        "name": "weather",
        "description": "Weather",
        "params": [
          {
            "name": "city",
            "type": "text",
            "required": true,
            "description": "City"
          }
        ]
      },
      {
        "name": "wiki",
        "description": "Wikipedia",
        "params": [
          {
            "name": "query",
            "type": "text",
            "required": true,
            "description": "Topic"
          }
        ]
      },
      {
        "name": "github",
        "description": "GitHub user/repo",
        "params": [
          {
            "name": "name",
            "type": "text",
            "required": true,
            "description": "user or owner/repo"
          }
        ]
      },
      {
        "name": "npm",
        "description": "npm package",
        "params": [
          {
            "name": "package",
            "type": "text",
            "required": true,
            "description": "Name"
          }
        ]
      },
      {
        "name": "crypto",
        "description": "Coin price",
        "params": [
          {
            "name": "coin",
            "type": "text",
            "required": true,
            "description": "bitcoin, ethereum…"
          }
        ]
      },
      {
        "name": "currency",
        "description": "FX convert",
        "params": [
          {
            "name": "amount",
            "type": "number",
            "required": true,
            "description": "Amount"
          },
          {
            "name": "from",
            "type": "text",
            "required": true,
            "description": "USD"
          },
          {
            "name": "to",
            "type": "text",
            "required": true,
            "description": "EUR"
          }
        ]
      },
      {
        "name": "shorten",
        "description": "Short URL",
        "params": [
          {
            "name": "url",
            "type": "text",
            "required": true,
            "description": "URL"
          }
        ]
      },
      {
        "name": "ip",
        "description": "IP lookup",
        "params": [
          {
            "name": "query",
            "type": "text",
            "required": true,
            "description": "IP or host"
          }
        ]
      },
      {
        "name": "translate",
        "description": "Translate text",
        "params": [
          {
            "name": "text",
            "type": "text",
            "required": true,
            "description": "Text"
          },
          {
            "name": "to",
            "type": "text",
            "required": true,
            "description": "Target lang e.g. de"
          }
        ]
      },
      {
        "name": "time",
        "description": "Time in a zone",
        "params": [
          {
            "name": "zone",
            "type": "text",
            "required": true,
            "description": "Europe/Paris"
          }
        ]
      }
    ]
  },
  {
    "name": "truthordare",
    "description": "Get a community-friendly truth or dare",
    "category": "fun",
    "enabled": true,
    "params": [
      {
        "name": "type",
        "type": "text",
        "required": false,
        "description": "Choose truth, dare, or let the bot choose"
      }
    ]
  },
  {
    "name": "unban",
    "description": "Unban a user",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "id",
        "type": "text",
        "required": true,
        "description": "User ID"
      },
      {
        "name": "reason",
        "type": "text",
        "required": false,
        "description": "Reason"
      }
    ]
  },
  {
    "name": "unlock",
    "description": "Unlock the current channel",
    "category": "mod",
    "enabled": true
  },
  {
    "name": "untimeout",
    "description": "Remove timeout from a user",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "User"
      }
    ]
  },
  {
    "name": "unvmute",
    "description": "Unmute a voice muted member!",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "User to unmute"
      }
    ]
  },
  {
    "name": "userinfo",
    "description": "Display user information",
    "category": "tools",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": false,
        "description": "User"
      }
    ]
  },
  {
    "name": "vmute",
    "description": "Server Mute a member in voice channel",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "User to mute"
      },
      {
        "name": "reason",
        "type": "text",
        "required": false,
        "description": "Reason for mute"
      }
    ]
  },
  {
    "name": "volume",
    "description": "Adjust the volume",
    "category": "music",
    "enabled": true,
    "params": [
      {
        "name": "amount",
        "type": "integer",
        "required": true,
        "description": "Volume (0-100)"
      }
    ]
  },
  {
    "name": "warn",
    "description": "Warn a user",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "user",
        "type": "user",
        "required": true,
        "description": "User"
      },
      {
        "name": "reason",
        "type": "text",
        "required": true,
        "description": "Reason"
      }
    ]
  },
  {
    "name": "warnings",
    "description": "View or delete warnings",
    "category": "mod",
    "enabled": true,
    "subs": [
      {
        "name": "list",
        "description": "View warnings for a user",
        "params": [
          {
            "name": "user",
            "type": "user",
            "required": false,
            "description": "User"
          }
        ]
      },
      {
        "name": "remove",
        "description": "Delete one warning",
        "params": [
          {
            "name": "user",
            "type": "user",
            "required": true,
            "description": "User"
          },
          {
            "name": "id",
            "type": "text",
            "required": true,
            "description": "Warning ID or number from /warnings list"
          }
        ]
      },
      {
        "name": "clear",
        "description": "Delete all warnings for a user",
        "params": [
          {
            "name": "user",
            "type": "user",
            "required": true,
            "description": "User"
          }
        ]
      }
    ]
  },
  {
    "name": "welcome",
    "description": "Manage welcome messages",
    "category": "server",
    "enabled": true,
    "subs": [
      {
        "name": "setup",
        "description": "Setup welcome messages",
        "params": [
          {
            "name": "channel",
            "type": "channel",
            "required": true,
            "description": "Welcome channel"
          },
          {
            "name": "message",
            "type": "text",
            "required": true,
            "description": "Message (use {user}, {server}, {memberCount})"
          },
          {
            "name": "auto_role",
            "type": "role",
            "required": false,
            "description": "Role to give on join"
          }
        ]
      },
      {
        "name": "disable",
        "description": "Disable welcome messages",
        "params": []
      },
      {
        "name": "test",
        "description": "Test the welcome message",
        "params": []
      }
    ]
  },
  {
    "name": "whitelist",
    "description": "Manage AutoMod whitelist",
    "category": "mod",
    "enabled": true,
    "params": [
      {
        "name": "type",
        "type": "text",
        "required": true,
        "description": "Whitelist type"
      },
      {
        "name": "action",
        "type": "text",
        "required": true,
        "description": "Action"
      },
      {
        "name": "target",
        "type": "text",
        "required": false,
        "description": "User/Role/Channel ID or mention"
      }
    ]
  },
  {
    "name": "work",
    "description": "Work a shift and earn points",
    "category": "fun",
    "enabled": true
  },
  {
    "name": "wouldyourather",
    "description": "Ask the server a Would You Rather question",
    "category": "fun",
    "enabled": true,
    "params": [
      {
        "name": "option_a",
        "type": "text",
        "required": false,
        "description": "Custom option A"
      },
      {
        "name": "option_b",
        "type": "text",
        "required": false,
        "description": "Custom option B"
      }
    ]
  }
];
