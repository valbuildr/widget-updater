async function getPronouns(username: string): Promise<string> {
    const req = await fetch(`https://en.pronouns.page/api/public/v3/profile/get/${username}`);
    const data = await req.json() as any;

    const pronouns = data.profiles[0].pronouns.filter((p: any) => p.opinion === "yes");
    if (pronouns.length >= 1) {
        const featured = pronouns[0].value.replaceAll("&", "/");
        const extras = pronouns.length - 1;

        if (extras === 0) {
            return featured;
        } else {
            return `${featured} +${extras}`;
        }
    } else {
        return "Unknown";
    }
}

async function getGithubStats(): Promise<{ repos: number; sponsors: number; }> {
    const query = `
        query {
            viewer {
                repositories(privacy: PUBLIC) {
                    totalCount
                }
                ... on Sponsorable {
                    sponsors {
                        totalCount
                    }
                }
            }
        }
    `;

    const req = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: {
            "Authorization": `bearer ${process.env.GITHUB_TOKEN!}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ query }),
    });
    const data = await req.json() as any;

    const repos = data.data?.viewer?.repositories?.totalCount ?? 0;
    const sponsors = data.data?.viewer?.sponsors?.totalCount ?? 0;

    return { repos, sponsors };
}

async function getYoutubeStats(channelId: string): Promise<{ subscribers: number; videos: number }> {
    const params = new URLSearchParams({
        part: "statistics",
        id: channelId,
        key: process.env.YOUTUBE_API_KEY!,
    });

    const req = await fetch(`https://www.googleapis.com/youtube/v3/channels?${params}`);
    const data = await req.json() as any;

    const stats = data.items[0].statistics;

    return {
        subscribers: parseInt(stats.subscriberCount ?? "0"),
        videos: parseInt(stats.videoCount ?? "0"),
    };
}

async function getDiscordMembers(guildId: string): Promise<number> {
    const req = await fetch(`https://discord.com/api/guilds/${guildId}/widget.json`);
    const data = await req.json() as any;

    return data.presence_count ?? 0;
}

async function updateWidget() {
    const pronouns = await getPronouns(process.env.PRONOUNS_USERNAME!);
    const github = await getGithubStats();
    const youtube = await getYoutubeStats(process.env.YOUTUBE_CHANNEL_ID!);
    const discord = await getDiscordMembers(process.env.DISCORD_GUILD_ID!);
    const timestamp = new Date().toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
    }).replace(" AM", "a").replace(" PM", "p");

    const data: {
        data: {
            dynamic: {
                type: 1;
                name: string;
                value: string;
            }[];
        }
    } = {
        data: {
            dynamic: [
                {
                    type: 1,
                    name: "stat_1",
                    value: pronouns,
                },
                {
                    type: 1,
                    name: "stat_2",
                    value: github.repos.toLocaleString(),
                },
                {
                    type: 1,
                    name: "stat_3",
                    value: github.sponsors.toLocaleString(),
                },
                {
                    type: 1,
                    name: "stat_4",
                    value: youtube.subscribers.toLocaleString(),
                },
                {
                    type: 1,
                    name: "stat_5",
                    value: youtube.videos.toLocaleString(),
                },
                {
                    type: 1,
                    name: "stat_6",
                    value: discord.toLocaleString(),
                },
                {
                    type: 1,
                    name: "last_update",
                    value: timestamp,
                }
            ]
        }
    };

    const req = await fetch(`https://discord.com/api/v9/applications/${process.env.DISCORD_APP_ID!}/users/${process.env.DISCORD_USER_ID!}/identities/0/profile`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bot ${process.env.DISCORD_TOKEN!}`,
            "User-Agent": "DiscordBot (https://github.com/discord/discord-api-docs, 1.0.0)"
        },
        body: JSON.stringify(data)
    });

    const d = await req.json();

    console.log(d);
}

updateWidget();
setInterval(updateWidget, 3_600_000); // hourly