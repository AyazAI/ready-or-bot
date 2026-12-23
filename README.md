# Ready or Bot

**Draw your home. Then play hide and seek in it against an AI that has never been there.**

![A small robot with a torch searches a dark flat. Pink dots show where it thinks the player is.](demo.gif)

Drag out your rooms, drop in the beds and wardrobes, and turn the lights off. You hide first and the bot comes looking with a torch. Then it hides and you get the torch. Whoever stays hidden longest wins.

The pink dots are what the bot is thinking: the bigger the dot, the more it suspects that spot. Hide in the same place twice and you'll see why that's a bad idea.

**[Play it](https://ayazai.github.io/ready-or-bot/)**, or download this repository and open `index.html`. Arrow keys on a computer, taps on a phone. No account, no API key.

**Your floor plan stays in your browser.** There is no server and nothing is uploaded, so there is no share link either.

## The rules

- The seeker counts to ten. Then it has 35 to 90 seconds, depending on the size of the home.
- The torch shines forward. Stand still for half a second and you look all the way round.
- Every piece of furniture is a hiding place. To check one, the seeker has to stop next to it for about a second.
- If the hider moves within three metres of the seeker, the seeker hears roughly where.
- The hider always knows where the seeker is. That's true for you and for the bot.

## Does it cope with a home it has never seen?

It practised in homes made by slicing a rectangle into rooms. I tested it in 120 homes made a different way, by sticking rooms onto each other the way people draw. The hider here picks a place at random and stays put, 360 rounds each.

| Seeker | Found the hider | Average time |
|---|---|---|
| Visits the furniture in random order | 53% | 27.5 s |
| Good hand-written rule, same suspicion map | 98% | 12.1 s |
| The bot | 99% | 10.7 s |

So most of the cleverness is in the suspicion map. The network beats a good rule, but not by much.

It is a better hider than a random one. Against the same seeker (the bot itself) it lasted 17.7 seconds instead of 10.7, and got away in 11% of rounds instead of 1%.

And the memory, over 243 homes, with a hider who goes to the same place every time:

| Round | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Seconds until found | 17.8 | 7.2 | 5.7 | 5.2 | 4.7 |

If the hider picks a new place each time, it stays between 16 and 19 seconds.

## How it works

**The suspicion map** is plain probability, not a network. It starts with a guess about where people hide, mostly furniture. What the torch sees is crossed off, a creak raises suspicion near the sound, and over time suspicion leaks to neighbouring squares, because you might have moved. Your earlier hiding places in this home get a head start. All of it is in [`src/game.js`](src/game.js).

**Two small networks** decide where to go, one for seeking (1,033 numbers) and one for hiding (1,081). Twice a second a network scores every place in the home: how far it is, how much suspicion you'd clear on the way, whether you'd be seen or heard getting there. They never get the floor plan itself, only those measurements, which is why a new home doesn't confuse them.

They learned by playing each other and a few simple players for about 235,000 rounds in invented homes, using reinforcement learning (PPO) written from scratch in [`tools/train.js`](tools/train.js). It took about 40 minutes on four processor cores.

It doesn't peek. [`test/test.js`](test/test.js) moves the hider to a different place the bot hasn't looked in and checks that it makes exactly the same choices.

## Read this before quoting it

- Every number comes from simulated players. Nobody has measured it against real people, so I don't know how hard it is for you.
- The networks don't learn while you play. What grows is the memory of where you hid, kept in your browser. "Make it forget" clears it.
- The bot's lines are pre-written, but they report what it is really doing.
- When it hides, it avoids its own recent hiding places and has random moods about furniture. I added that by hand, because otherwise it loved one plant.
- One square is about half a metre and there is one floor, no stairs.
- In the video the player follows a script, the home is invented, and parts are sped up. I picked the hiding place and the round.

## Run it yourself

```
node test/test.js                       # the rules are fair and the bot doesn't peek
node test/page.js                       # draws a home and plays it in a real browser (needs playwright)
node tools/measure.js > a.json          # the tables above, about 4 minutes
node tools/table.js a.json
node tools/train.js 300 my-brains.js    # train your own pair (mine was trained in two stretches, so yours will differ)
node build.js                           # pack everything into one file, ready-or-bot.html
```

## Earlier work

OpenAI's [hide and seek](https://openai.com/index/emergent-tool-use) from 2019 is the famous one: teams of agents in random rooms learned to build forts and use ramps. This is far smaller. It's one against one, nobody moves the furniture, and one of the players is you.

## Credits

Typefaces: [Londrina Solid](font/londrina-solid-OFL.txt) and [Rethink Sans](font/rethink-sans-OFL.txt), both SIL Open Font License. Code is MIT.
