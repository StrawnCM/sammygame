# Sammy’s Game · Version guide

[Play the game](https://jakestrawn.co/sammygame.html) · [Active development](https://github.com/StrawnCM/sammygame/tree/arcade/mental-math-v4) · [Classic main branch](https://github.com/StrawnCM/sammygame/tree/main)

For the game just before the spiders, pick **v4-action**. For the original five-round arcade, pick **v3-arcade-hosted**. For the three-world adventure, pick **v2-adventure**.

Each branch preserves a snapshot. The commit links stay pinned even if a branch moves. V0 groups early experiments, without assuming an exact order. Imported snapshots use the repository’s initial commit as a common base. Their import dates do not indicate when the games were written.

| Branch | What’s different | Run | Snapshot |
| --- | --- | --- | --- |
| [v4-tarantulas](https://github.com/StrawnCM/sammygame/tree/archive/v4-tarantulas) | Red tarantulas on all four tunnel surfaces | HTML | [5df044b](https://github.com/StrawnCM/sammygame/tree/5df044beaf9612748ad08e6ccdc10dc1ef54e4a5) |
| [v4-action](https://github.com/StrawnCM/sammygame/tree/archive/v4-action) | Meteor showers and three boss fights, before tarantulas | HTML | [bafaee4](https://github.com/StrawnCM/sammygame/tree/bafaee4a31e4784be77ef0b4097b9a6a7850e7e2) |
| [v4-mental-math](https://github.com/StrawnCM/sammygame/tree/archive/v4-mental-math) | First six-round build with Moon Hopper | HTML | [e0b6ad8](https://github.com/StrawnCM/sammygame/tree/e0b6ad8414df0127601ef513a18aa0052d121f0e) |
| [v3-arcade-hosted](https://github.com/StrawnCM/sammygame/tree/archive/v3-arcade-hosted) | Original five-round website build | HTML | [a251a03](https://github.com/StrawnCM/sammygame/tree/a251a03306425f933efe66045accc027cf0adea5) |
| [v3-arcade-source](https://github.com/StrawnCM/sammygame/tree/archive/v3-arcade-source) | Later Ghost Maze edits. Rebuilding differs from the hosted copy | Source | [2b882d7](https://github.com/StrawnCM/sammygame/tree/2b882d7fbfb91f33301c63b6f0545b8d09198bc7) |
| [v2-adventure](https://github.com/StrawnCM/sammygame/tree/archive/v2-adventure) | Space Mission, Medieval End and Parkour Ice Cream | Source | [3b0012a](https://github.com/StrawnCM/sammygame/tree/3b0012a1ae37b725885cc1eb753fd8e30c8d2991) |
| [v1-classic-highway](https://github.com/StrawnCM/sammygame/tree/archive/v1-classic-highway) | Neon Highway and multiplication tables | HTML | [fa9319d](https://github.com/StrawnCM/sammygame/tree/fa9319d55fe8eb68414a8ff774d0d33883fb5774) |
| [v1-classic-local](https://github.com/StrawnCM/sammygame/tree/archive/v1-classic-local) | Classic before Highway, with the level-one boss fix | HTML | [7bcc6c4](https://github.com/StrawnCM/sammygame/tree/7bcc6c4235261b20fe2de0d712b668d7a89df0f1) |
| [v0-four-stage](https://github.com/StrawnCM/sammygame/tree/archive/v0-four-stage) | Four stages with a final boss | HTML | [1167937](https://github.com/StrawnCM/sammygame/tree/1167937a4fff3e758571afc9791d4a9c85cac2db) |
| [v0-canyon-decor](https://github.com/StrawnCM/sammygame/tree/archive/v0-canyon-decor) | Canyon with scenery and speed slider fixes | HTML | [fa1c035](https://github.com/StrawnCM/sammygame/tree/fa1c035a8a1f49345aeadcdae3f9037c060ffac0) |
| [v0-canyon-first-upload](https://github.com/StrawnCM/sammygame/tree/archive/v0-canyon-first-upload) | First GitHub upload | HTML | [fff8353](https://github.com/StrawnCM/sammygame/tree/fff83532d2f827fd49150f28bf41db33e0c96919) |
| [v0-canyon](https://github.com/StrawnCM/sammygame/tree/archive/v0-canyon) | Alternate early Canyon build | HTML | [3de3e03](https://github.com/StrawnCM/sammygame/tree/3de3e03c836c149932e6a7b317b549585be216bb) |
| [v0-neon-defense](https://github.com/StrawnCM/sammygame/tree/archive/v0-neon-defense) | Standalone Neon Defense experiment | HTML | [e8e7ece](https://github.com/StrawnCM/sammygame/tree/e8e7ece7ce51c2b3880c54fe5e5c5806b87eb4de) |

**HTML** — Open the branch, select **sammygame.html**, download the raw file and open it in a desktop browser.

**Source** — Download the branch ZIP, extract it and run `npm ci` followed by `npm run dev` in the project folder. Use the local URL printed by Vite.

## Classic development history

Each link opens the version after that change merged. These milestones share the original Git history.

1. [Multi-level shooter and start screen](https://github.com/StrawnCM/sammygame/tree/0f4c14ae12c471590b6ec8a3cab7752e31fb4a5d)
2. [Pause controls](https://github.com/StrawnCM/sammygame/tree/5eea4ef3fabf4f6a95360ec843208bb4ff431bc1)
3. [Boat and missile changes](https://github.com/StrawnCM/sammygame/tree/ac643b5042ff244e77425cfda625c6bf623ab7ee)
4. [Per-level math questions](https://github.com/StrawnCM/sammygame/tree/11fdb8ef91ef518872007d8c93ae5d9eddecb0cb)
5. [Health pickups](https://github.com/StrawnCM/sammygame/tree/729e56c71c2cb030f2ed935fb451bdb7346b3ff0)
6. [Heart-based lives](https://github.com/StrawnCM/sammygame/tree/81e6d07c1cc59f0c3f0c00f7dd3017047466cca8)
7. [Randomized question order](https://github.com/StrawnCM/sammygame/tree/907b121ddc6e7116315db8da0ebc4a4d06fe8e1b)
8. [Shop and fourth-level multiplication](https://github.com/StrawnCM/sammygame/tree/8e79cafa76c19b4e3f8e73677d1315a4e481aae0)
9. [Loot chests and updated questions](https://github.com/StrawnCM/sammygame/tree/e70b6d97b78f6919cffc2e641f5bec6746337021)
10. [Laser guide](https://github.com/StrawnCM/sammygame/tree/4b7c501dc6b44697d8cf662e2aa9453dba2c216a)
11. [Targeting assist](https://github.com/StrawnCM/sammygame/tree/9d8e9546efc12196d830141234075902634c3672)
12. [Shorter second round](https://github.com/StrawnCM/sammygame/tree/121bc53dc1e55750cbc16317823ce51d147667fa)
13. [Boss battles and defeat animations](https://github.com/StrawnCM/sammygame/tree/af72d5cba65c5911e69f115a3b9c82b337f1ea02)
14. [First boss visibility fix](https://github.com/StrawnCM/sammygame/tree/7bcc6c4235261b20fe2de0d712b668d7a89df0f1)
15. [Neon Highway replaces the swamp](https://github.com/StrawnCM/sammygame/tree/fe05968f74aa2f524afe5bfa9ec5067580eadcee)
16. [Driving improvements](https://github.com/StrawnCM/sammygame/tree/62f5c0d6304a6a22052ef8acc9607c184456e285)
17. [Obstacle perspective](https://github.com/StrawnCM/sammygame/tree/04e92c92c123d3df8077bb99909b6c4041dc69d2)
18. [Vanishing point fixes](https://github.com/StrawnCM/sammygame/tree/b85807c4e4c542d623b760c6df936e0943ba388b)
19. [Multiplication tables throughout](https://github.com/StrawnCM/sammygame/tree/fa9319d55fe8eb68414a8ff774d0d33883fb5774)

## Keeping the archive useful

Start experiments on a new branch from the snapshot you like. Keep the archive branches at their saved commits. For small milestones in ongoing work, tag the commit. Publishing a version to the website is a separate step.
