window.BitSim = window.BitSim || {};
window.BitSim.data = window.BitSim.data || {};

window.BitSim.data.events = [
  /* ------------------------------------------------------------------ child */
  {
    id: 'child_school_play',
    bracket: 'child',
    minAge: 5,
    maxAge: 9,
    weight: 2,
    title: 'The School Play',
    prompt: 'You have been cast as Tree #3 in the class production. Tree #3 has no lines, but it does have a hat.',
    choices: [
      {
        label: 'Commit fully to the tree',
        effects: { happiness: 4, smarts: 1, looks: 1 },
        outcomes: [
          { text: 'You sway with real tree energy. A parent in the front row whispers that the tree is the emotional core of the show.', weight: 2, effects: { happiness: 4, looks: 1 } },
          { text: 'Midway through your big sway you topple into the cardboard sun. The audience applauds, assuming it was a choice.', weight: 1, effects: { happiness: -2, health: -1 } }
        ]
      },
      {
        label: 'Demand a speaking role',
        effects: { happiness: -2, smarts: 2, karma: -1 },
        outcomes: [
          { text: 'The teacher grants you one line. You deliver it like a threat, and somehow it works.', weight: 2, effects: { happiness: 5, smarts: 1 } },
          { text: 'You are reassigned to Tree #4, a role widely regarded as a demotion. The hat is smaller.', weight: 1, effects: { happiness: -4 } }
        ]
      },
      {
        label: 'Hide behind the curtain',
        effects: { happiness: 2, smarts: -1 },
        outcomes: [
          { text: 'Nobody notices you are gone until the finale, when a real tree would have been visible. You feel free.', weight: 1, effects: { happiness: 3 } },
          { text: 'The curtain shifts and exposes you eating a granola bar during the emotional monologue. The teacher writes a note home.', weight: 2, effects: { happiness: -3, health: 1 } }
        ]
      }
    ]
  },
  {
    id: 'child_homework_hiding',
    bracket: 'child',
    minAge: 6,
    maxAge: 11,
    weight: 2,
    title: 'Where Is the Homework?',
    prompt: 'Your math worksheet is due in nine minutes and currently exists only in your imagination.',
    choices: [
      {
        label: 'Blame the dog',
        effects: { happiness: 1, karma: -3 },
        outcomes: [
          { text: 'The dog cannot defend itself and takes the fall. It stares at you afterward with a look that says "I know what you did."', weight: 2, effects: { karma: -2, happiness: 1 } },
          { text: 'Your parents point out that you do not own a dog. The lie collapses with remarkable speed.', weight: 1, effects: { happiness: -3, karma: -1 } }
        ]
      },
      {
        label: 'Do it at lightning speed',
        effects: { smarts: 3, health: -2 },
        outcomes: [
          { text: 'You invent a new branch of mathematics. It is wrong, but it is confident, and confidence counts for a lot.', weight: 2, effects: { smarts: 3, happiness: 1 } },
          { text: 'You finish question one and hand in a page of pencil shavings and hope.', weight: 1, effects: { smarts: -1, happiness: -2 } }
        ]
      },
      {
        label: 'Confess immediately',
        effects: { happiness: -1, karma: 3, smarts: 1 },
        outcomes: [
          { text: 'The teacher appreciates the honesty and gives you an extra day. You use that extra day to forget again.', weight: 2, effects: { karma: 2, happiness: -1 } },
          { text: 'You are sentenced to silent reading while everyone else eats snacks. The book is about a very organized child.', weight: 1, effects: { happiness: -3, smarts: 2 } }
        ]
      }
    ]
  },
  {
    id: 'child_school_bully',
    bracket: 'child',
    minAge: 7,
    maxAge: 12,
    weight: 2,
    title: 'The Hallway Situation',
    prompt: 'A kid two grades up keeps stealing your eraser. Not a nice eraser. Just yours.',
    choices: [
      {
        label: 'Tell a teacher',
        effects: { happiness: 2, karma: 3 },
        outcomes: [
          { text: 'The teacher gives a stern speech about respect. The eraser is returned with a bite mark.', weight: 2, effects: { happiness: 2, karma: 2 } },
          { text: 'The teacher asks if you are sure it was an eraser. You begin to doubt your own memory.', weight: 1, effects: { happiness: -2, smarts: 1 } }
        ]
      },
      {
        label: 'Invent a decoy eraser',
        effects: { smarts: 3, happiness: 1 },
        outcomes: [
          { text: 'You craft a fake eraser from a cheese cube. The thief steals it, eats it, and is deeply confused by the texture.', weight: 2, effects: { smarts: 2, happiness: 3 } },
          { text: 'The cheese decoy goes unnoticed and starts to smell. Your backpack is now a biohazard. ', weight: 1, effects: { happiness: -2, health: -1 } }
        ]
      },
      {
        label: 'Stare them down',
        effects: { happiness: 1, health: -1, karma: -1 },
        outcomes: [
          { text: 'You lock eyes for a full minute. They back off. You feel weirdly powerful.', weight: 1, effects: { happiness: 3, karma: -1 } },
          { text: 'They stare back until you both get sent to the principal for the longest eye contact in school history.', weight: 2, effects: { happiness: -1, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'child_juice_box',
    bracket: 'child',
    minAge: 5,
    maxAge: 8,
    weight: 3,
    title: 'Crushed Juice Box',
    prompt: 'Someone crushed your juice box in your lunch bag. It has ruined your sandwich in a way that feels personal.',
    choices: [
      {
        label: 'Drink the sandwich juice',
        effects: { health: -2, happiness: 1 },
        outcomes: [
          { text: 'It is warm and tastes like a bag. You finish it anyway out of respect for the sandwich.', weight: 2, effects: { health: -1, happiness: 1 } },
          { text: 'You sip it and immediately improve your hydration. The bag taste is a small price.', weight: 1, effects: { health: 2, happiness: 2 } }
        ]
      },
      {
        label: 'Launch a full investigation',
        effects: { smarts: 2, happiness: 1 },
        outcomes: [
          { text: 'You dust for fingerprints using glue sticks. The culprit is caught before recess ends.', weight: 2, effects: { smarts: 2, happiness: 3 } },
          { text: 'Your investigation implicates four innocent kids and a cardboard box. The case goes cold.', weight: 1, effects: { smarts: 1, happiness: -2 } }
        ]
      },
      {
        label: 'Eat everyone else\'s lunch',
        effects: { happiness: 3, karma: -6 },
        outcomes: [
          { text: 'You become the lunchroom\'s least popular figure. The juice situation, you argue, was systemic.', weight: 2, effects: { happiness: 3, karma: -3 } },
          { text: 'You are caught mid-bite in another kid\'s sandwich. Your parents receive a phone call about "the incident."', weight: 1, effects: { happiness: -3, karma: -4 } }
        ]
      }
    ]
  },
  {
    id: 'child_loose_tooth',
    bracket: 'child',
    minAge: 5,
    maxAge: 8,
    weight: 3,
    title: 'The Loose Tooth',
    prompt: 'One of your front teeth is hanging on with remarkable dedication. It is now affecting your speech.',
    choices: [
      {
        label: 'Yank it out',
        effects: { health: 1, happiness: 2 },
        outcomes: [
          { text: 'One decisive pull and it is done. You now speak with a whistling lisp and immediately enjoy the attention.', weight: 2, effects: { happiness: 3, looks: -1 } },
          { text: 'The pull takes three attempts and leaves a taste of pennies. The tooth is free, and so are you.', weight: 1, effects: { health: -1, happiness: 3 } }
        ]
      },
      {
        label: 'Keep wiggling it for weeks',
        effects: { happiness: 1, health: -1 },
        outcomes: [
          { text: 'You stretch this out enough to win a small bet in the cafeteria. Tooth economics are real.', weight: 1, effects: { happiness: 1, money: 5 } },
          { text: 'You wiggle it so long that it dangles during dinner. Your grandfather offers to finish the job with pliers.', weight: 2, effects: { happiness: -1, health: -1 } }
        ]
      },
      {
        label: 'Trade it to the Tooth Fairy',
        effects: { happiness: 2, money: 10 },
        outcomes: [
          { text: 'You leave it under the pillow with a formal thank-you note. The Tooth Fairy pays extra for professionalism.', weight: 2, effects: { happiness: 2, money: 15 } },
          { text: 'Your sibling finds the tooth first and replaces it with a kernel of corn. The Tooth Fairy is not amused.', weight: 1, effects: { happiness: -2, karma: -1 } }
        ]
      }
    ]
  },
  {
    id: 'child_hamster_funeral',
    bracket: 'child',
    minAge: 6,
    maxAge: 11,
    weight: 2,
    title: 'Hamster Situation',
    prompt: 'Mr. Nibbles, your pet hamster, has stopped moving. Your parents describe him as "sleeping," which is generous.',
    choices: [
      {
        label: 'Hold a full ceremony',
        effects: { happiness: -2, karma: 4, smarts: 1 },
        outcomes: [
          { text: 'You deliver a eulogy that lasts longer than the hamster lived. Three neighbors attend out of pure curiosity.', weight: 2, effects: { happiness: 2, karma: 3 } },
          { text: 'It begins to rain halfway through the ceremony. Nobody brought an umbrella for a hamster.', weight: 1, effects: { happiness: -3, health: -1 } }
        ]
      },
      {
        label: 'Demand a replacement hamster',
        effects: { happiness: 2, money: -10 },
        outcomes: [
          { text: 'The new hamster is identical in every way except it seems to remember something. It does not explain.', weight: 2, effects: { happiness: 3, money: -15 } },
          { text: 'The pet store offers a goldfish at a discount. It is not the same, and the goldfish knows it.', weight: 1, effects: { happiness: -1, money: -5 } }
        ]
      },
      {
        label: 'Claim the hamster is fine',
        effects: { happiness: -1, smarts: -1 },
        outcomes: [
          { text: 'You keep him in the cage for four days and give updates on his sleep. The updates become increasingly tense.', weight: 2, effects: { happiness: -3, smarts: -1 } },
          { text: 'You give the eulogy anyway, while claiming he is fine. The mixed messaging confuses everyone, including you.', weight: 1, effects: { happiness: 1, karma: 1 } }
        ]
      }
    ]
  },
  {
    id: 'child_sibling_toy',
    bracket: 'child',
    minAge: 3,
    maxAge: 10,
    weight: 3,
    title: 'The Toy Dispute',
    prompt: 'Your sibling has taken your favourite toy hostage behind a locked bathroom door. Negotiations have stalled.',
    choices: [
      {
        label: 'Negotiate a trade',
        effects: { smarts: 2, happiness: 1, karma: 2 },
        outcomes: [
          { text: 'You trade two lesser toys and a promise you never intend to keep. Diplomatic history is made in the hallway.', weight: 2, effects: { smarts: 1, happiness: 3 } },
          { text: 'The trade falls apart when both sides discover the toys were broken the whole time. Nobody wins, everyone cries.', weight: 1, effects: { happiness: -3 } }
        ]
      },
      {
        label: 'Escalate to a parent',
        effects: { happiness: -1, karma: 1 },
        outcomes: [
          { text: 'A parent rules in your favour and the toy is returned. Your sibling files an appeal within thirty seconds.', weight: 2, effects: { happiness: 2 } },
          { text: 'The parent confiscates the toy from everyone involved. It is placed on a high shelf and becomes a legend.', weight: 1, effects: { happiness: -4, karma: 1 } }
        ]
      },
      {
        label: 'Siege the bathroom',
        effects: { happiness: 2, health: -2, karma: -3 },
        outcomes: [
          { text: 'You slide a note under the door demanding the toy. The note is folded into a boat and floated back to you. War is declared.', weight: 2, effects: { happiness: 1, health: -1 } },
          { text: 'The bathroom door finally opens and you claim the toy. Your sibling claims the moral high ground and keeps it for years.', weight: 1, effects: { happiness: 3, karma: -2 } }
        ]
      }
    ]
  },
  {
    id: 'child_video_game_boss',
    bracket: 'child',
    minAge: 6,
    maxAge: 12,
    weight: 2,
    title: 'The Impossible Boss',
    prompt: 'You have died to the same video game boss forty times. It is a large bee with a sceptre.',
    choices: [
      {
        label: 'Stay up all night',
        effects: { happiness: 4, health: -4, smarts: 1 },
        outcomes: [
          { text: 'At 3 a.m. the bee falls. You weep quietly and immediately begin the next level, which has two bees.', weight: 2, effects: { happiness: 5, health: -3 } },
          { text: 'You fall asleep on the controller. When you wake up, the game has progressed somehow. Nobody will ever explain this.', weight: 1, effects: { happiness: 2, health: -3, smarts: 1 } }
        ]
      },
      {
        label: 'Ask an older kid for help',
        effects: { happiness: 2, karma: 1 },
        outcomes: [
          { text: 'An older kid beats the boss in nine seconds without looking. You feel both grateful and diminished.', weight: 2, effects: { happiness: 2 } },
          { text: 'The older kid dies faster than you ever did. He hands back the controller in silence. A partnership ends.', weight: 1, effects: { happiness: -2, smarts: 1 } }
        ]
      },
      {
        label: 'Read a strategy guide',
        effects: { smarts: 3, happiness: 1 },
        outcomes: [
          { text: 'The guide explains the boss has a weakness. You apply knowledge and feel like a scientist. The bee never stood a chance.', weight: 2, effects: { smarts: 3, happiness: 3 } },
          { text: 'The guide is for a different game entirely. You learn more than you needed about a sailing simulator.', weight: 1, effects: { smarts: 2, happiness: -1 } }
        ]
      }
    ]
  },
  {
    id: 'child_talent_show',
    bracket: 'child',
    minAge: 6,
    maxAge: 12,
    weight: 2,
    title: 'Talent Show Sign-Ups',
    prompt: 'The talent show sign-up sheet is on the wall. Your talent is currently undecided but your confidence is enormous.',
    choices: [
      {
        label: 'Sign up to sing',
        effects: { happiness: 3, looks: 1 },
        outcomes: [
          { text: 'You sing every note of the song. Not the right notes, but every one of them. The crowd applauds out of relief.', weight: 2, effects: { happiness: 4, looks: 1 } },
          { text: 'Your voice cracks in the second chorus. It cracks with such authority that a teacher asks you to do it again.', weight: 1, effects: { happiness: 1, looks: -1 } }
        ]
      },
      {
        label: 'Do magic badly',
        effects: { happiness: 2, smarts: 1 },
        outcomes: [
          { text: 'The rabbit escapes the hat and hides in the gymnasium for two weeks. You are remembered.', weight: 2, effects: { happiness: 3, smarts: 1 } },
          { text: 'The trick fails so completely that the audience assumes it is a commentary on illusion. You are called brave.', weight: 1, effects: { happiness: 2 } }
        ]
      },
      {
        label: 'Sign up, then vanish',
        effects: { happiness: -2, karma: -2 },
        outcomes: [
          { text: 'Your name is called to silence. You are in the bathroom, breathing slowly and feeling like a phantom.', weight: 2, effects: { happiness: -3, health: 1 } },
          { text: 'A teacher covers for you with a story about a stomach ache. People believe it for years.', weight: 1, effects: { happiness: -1, karma: -1 } }
        ]
      }
    ]
  },
  {
    id: 'child_science_fair',
    bracket: 'child',
    minAge: 8,
    maxAge: 12,
    weight: 2,
    once: true,
    title: 'Science Fair Deadline',
    prompt: 'The science fair is tomorrow and your volcano is still a bottle of ketchup and ambition.',
    choices: [
      {
        label: 'Build it properly overnight',
        effects: { smarts: 4, health: -3, happiness: 1 },
        outcomes: [
          { text: 'Your volcano erupts on cue and earns a blue ribbon. Your parents say nothing about the pantry being empty.', weight: 2, effects: { smarts: 3, happiness: 4 } },
          { text: 'The volcano erupts in a way that stains the classroom ceiling. You are given a merit certificate for "impact."', weight: 1, effects: { smarts: 2, happiness: 1, karma: -1 } }
        ]
      },
      {
        label: 'Present the ketchup bottle',
        effects: { happiness: 2, smarts: -2, looks: 1 },
        outcomes: [
          { text: 'You describe the bottle with total conviction. A judge asks follow-up questions. You invent an entire field of study.', weight: 2, effects: { happiness: 3, smarts: 1 } },
          { text: 'You squeeze the bottle for dramatic effect. It goes into the judges. You do not place first.', weight: 1, effects: { happiness: -3, karma: -2 } }
        ]
      },
      {
        label: 'Copy a project from the internet',
        effects: { happiness: -1, smarts: 1, karma: -3 },
        outcomes: [
          { text: 'The project is beautiful and completely beyond you. During questioning you claim to have "had help from a lab."', weight: 2, effects: { happiness: -2, karma: -2 } },
          { text: 'A classmate recognises the exact same project from last year. The judges exchange a long, quiet look.', weight: 1, effects: { happiness: -4, karma: -3 } }
        ]
      }
    ]
  },
  {
    id: 'child_grounded',
    bracket: 'child',
    minAge: 5,
    maxAge: 12,
    weight: 2,
    title: 'Grounded',
    prompt: 'You are grounded for a week. The offence was minor; the sentence is a lifetime movie.',
    choices: [
      {
        label: 'Serve the sentence quietly',
        effects: { happiness: -2, karma: 3, smarts: 1 },
        outcomes: [
          { text: 'You reread the same comic eleven times and develop a rich inner life. The week ends early for good behaviour.', weight: 2, effects: { happiness: 1, smarts: 2, karma: 2 } },
          { text: 'You stare out the window while your friends play. A bird lands near you and seems to judge. The week feels like a month.', weight: 1, effects: { happiness: -4, smarts: 1 } }
        ]
      },
      {
        label: 'Escape through the window',
        effects: { happiness: 4, health: -2, karma: -4 },
        outcomes: [
          { text: 'You sneak out, play for an hour, and return undetected. The escape becomes the best story you will ever tell.', weight: 2, effects: { happiness: 5, karma: -2 } },
          { text: 'You are caught halfway out the window by a neighbour who waves. Your sentence is extended to two weeks.', weight: 1, effects: { happiness: -5, karma: -3 } }
        ]
      },
      {
        label: 'Negotiate a plea deal',
        effects: { happiness: 2, smarts: 2 },
        outcomes: [
          { text: 'You offer to do the dishes for a year. The deal is accepted, badly for you, wisely for your parents.', weight: 2, effects: { happiness: 2, karma: 3 } },
          { text: 'You talk for twenty minutes and somehow earn an extra day. The negotiation itself is considered the offence.', weight: 1, effects: { happiness: -3, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'child_bad_haircut',
    bracket: 'child',
    minAge: 4,
    maxAge: 11,
    weight: 2,
    title: 'The Haircut',
    prompt: 'Your parent has cut your hair at the kitchen table. The result resembles a decision more than a style.',
    choices: [
      {
        label: 'Wear it proudly',
        effects: { happiness: 2, looks: -2, karma: 1 },
        outcomes: [
          { text: 'You tell everyone it is intentional. Two kids copy it. Trends are just confidence with a bad haircut.', weight: 2, effects: { happiness: 3, looks: 1 } },
          { text: 'You are secretly photographed and become the face of the school yearbook accidents page.', weight: 1, effects: { happiness: -4, looks: -2 } }
        ]
      },
      {
        label: 'Wear a hat forever',
        effects: { happiness: 1, health: -1, looks: 1 },
        outcomes: [
          { text: 'You wear the hat for three weeks including at dinner and in the bath. It becomes part of your identity.', weight: 2, effects: { happiness: 2, looks: 1 } },
          { text: 'A teacher makes you remove the hat for a fire drill. A whole assembly sees the kitchen table hairdo.', weight: 1, effects: { happiness: -3, looks: -2 } }
        ]
      },
      {
        label: 'Fix it yourself',
        effects: { happiness: -1, looks: -4, smarts: 1 },
        outcomes: [
          { text: 'You attempt a correction. The correction requires a correction. Your head now looks like a diagram of mistakes.', weight: 2, effects: { looks: -5, happiness: -3 } },
          { text: 'Against all odds, the fix works. You now have a haircut that people ask for by your name.', weight: 1, effects: { looks: 3, happiness: 3 } }
        ]
      }
    ]
  },
  {
    id: 'child_braces',
    bracket: 'child',
    minAge: 9,
    maxAge: 12,
    weight: 2,
    once: true,
    title: 'Braces Day',
    prompt: 'You have been fitted with braces. Your mouth feels like a hardware store and your smile has a warranty.',
    choices: [
      {
        label: 'Accept the metal',
        effects: { looks: -2, health: 2, happiness: -1 },
        outcomes: [
          { text: 'You stop trying to smile and develop a knowing smirk instead. The smirk becomes iconic.', weight: 2, effects: { looks: 1, happiness: 2 } },
          { text: 'You cheerfully eat only soup for two weeks. A neighbour comments that you have grown quieter and "more mature."', weight: 1, effects: { health: 2, happiness: -2 } }
        ]
      },
      {
        label: 'Pick the wildest colour',
        effects: { looks: 1, happiness: 3 },
        outcomes: [
          { text: 'Neon green bands. People ask about them. You become a small local celebrity for reasons you did not plan.', weight: 2, effects: { happiness: 4, looks: 2 } },
          { text: 'The colour turns your mouth into an avant-garde piece. The dentist says "bold" in a tone you cannot identify.', weight: 1, effects: { happiness: 1, looks: -1 } }
        ]
      },
      {
        label: 'Try to remove them yourself',
        effects: { health: -5, looks: -2, karma: -1 },
        outcomes: [
          { text: 'You bend a wire with a pair of pliers. Your mouth looks surprised and you have to go back to the dentist.', weight: 2, effects: { health: -4, looks: -2 } },
          { text: 'A bracket comes loose and you swallow it. Nobody knows where it is now. Including the doctors.', weight: 1, effects: { health: -3, happiness: -1 } }
        ]
      }
    ]
  },
  {
    id: 'child_growth_spurt',
    bracket: 'child',
    minAge: 10,
    maxAge: 12,
    weight: 2,
    title: 'Growth Spurt',
    prompt: 'You have grown four centimetres in a season and now own nothing that fits.',
    choices: [
      {
        label: 'Embrace the length',
        effects: { happiness: 2, looks: 2, health: -1 },
        outcomes: [
          { text: 'You are suddenly tall enough to reach things and be asked to reach things. A whole new social role opens up.', weight: 2, effects: { happiness: 3, looks: 2 } },
          { text: 'You grow so fast that your body sends an invoice in the form of aching knees. The knees are very clear.', weight: 1, effects: { health: -3, happiness: -1 } }
        ]
      },
      {
        label: 'Ask for new clothes',
        effects: { happiness: 2, looks: 3, money: -40 },
        outcomes: [
          { text: 'A shopping trip happens. You emerge with trousers of correct length and a confidence that is frankly new.', weight: 2, effects: { looks: 3, happiness: 3, money: -40 } },
          { text: 'The new clothes are bought a size too large "to grow into." You spend a year looking like a small tent.', weight: 1, effects: { looks: -2, happiness: -2, money: -30 } }
        ]
      },
      {
        label: 'Cut the old clothes',
        effects: { happiness: 1, looks: -1, smarts: 1 },
        outcomes: [
          { text: 'You convert three pairs of trousers into shorts with scissors and vision. Two are wearable.', weight: 2, effects: { happiness: 2, money: 20 } },
          { text: 'The hemming goes sideways and one leg is noticeably shorter. You walk with a new, unwanted gait.', weight: 1, effects: { looks: -3, happiness: -2 } }
        ]
      }
    ]
  },
  {
    id: 'child_found_wallet',
    bracket: 'child',
    minAge: 6,
    maxAge: 12,
    weight: 2,
    title: 'Found Wallet',
    prompt: 'A wallet lies on the pavement with forty dollars and a driver licence inside. Nobody is watching.',
    choices: [
      {
        label: 'Return it',
        effects: { karma: 8, happiness: 2, money: 10 },
        outcomes: [
          { text: 'The owner is extremely grateful and gives you a reward, which you accept with practised humility.', weight: 2, effects: { karma: 6, money: 20, happiness: 3 } },
          { text: 'The owner inspects the wallet and asks if there was more money in it. Good deeds have fine print.', weight: 1, effects: { karma: 3, happiness: -2 } }
        ]
      },
      {
        label: 'Keep the cash',
        effects: { money: 40, karma: -10, happiness: 1 },
        outcomes: [
          { text: 'You buy snacks for a week and feel enormous until the guilt arrives, roughly on day four.', weight: 2, effects: { money: 40, karma: -6, happiness: -1 } },
          { text: 'The wallet belonged to your neighbour, who now asks you about it at every opportunity.', weight: 1, effects: { money: 40, karma: -8, happiness: -3 } }
        ]
      },
      {
        label: 'Hand it to an adult',
        effects: { karma: 4, happiness: 1 },
        outcomes: [
          { text: 'The adult says they will handle it. You will never know how this ends, and that is the point of trust.', weight: 2, effects: { karma: 3, happiness: 1 } },
          { text: 'The adult pockets the cash and buys a lottery ticket. You have learned something expensive about people.', weight: 1, effects: { karma: -1, smarts: 2 } }
        ]
      }
    ]
  },
  {
    id: 'child_imaginary_friend',
    bracket: 'child',
    minAge: 3,
    maxAge: 8,
    weight: 2,
    title: 'Imaginary Friend',
    prompt: 'You have invented a friend named Captain Gribble. Captain Gribble has opinions about your bedtime.',
    choices: [
      {
        label: 'Let him negotiate',
        effects: { happiness: 3, smarts: 1 },
        outcomes: [
          { text: 'Captain Gribble argues your case for a later bedtime. Your parents accuse you of using a proxy. Correctly.', weight: 2, effects: { happiness: 3, smarts: 1 } },
          { text: 'Your parents address Captain Gribble directly, and you must improvise his replies. You do it. It is exhausting.', weight: 1, effects: { happiness: 1, smarts: 2 } }
        ]
      },
      {
        label: 'Blame him for everything',
        effects: { karma: -3, happiness: 2 },
        outcomes: [
          { text: 'Broken lamp: Gribble. Spilled milk: Gribble. A surprisingly good run of blaming ends with a lecture.', weight: 2, effects: { happiness: 2, karma: -3 } },
          { text: 'Your parents begin to worry about Captain Gribble. You now have a secret and a small amount of guilt.', weight: 1, effects: { happiness: -1, karma: -2 } }
        ]
      },
      {
        label: 'Retire him',
        effects: { happiness: -2, smarts: 2 },
        outcomes: [
          { text: 'You send Captain Gribble off to "explore the sea." You feel oddly grown up and oddly sad.', weight: 2, effects: { happiness: -2, smarts: 2 } },
          { text: 'Captain Gribble returns two weeks later with new characters. Your mind is too good to retire.', weight: 1, effects: { happiness: 3, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'child_tree_house',
    bracket: 'child',
    minAge: 7,
    maxAge: 12,
    weight: 2,
    title: 'Tree House Build',
    prompt: 'You and two friends are building a tree house from planks you do not have permission to use.',
    choices: [
      {
        label: 'Build it anyway',
        effects: { happiness: 4, health: -3, smarts: 2 },
        outcomes: [
          { text: 'It stands for eleven minutes and four of you sit in it. That is enough time for legends.', weight: 2, effects: { happiness: 5, health: -1 } },
          { text: 'It collapses mid-inspection. You now have a bunker and a very clear understanding of load-bearing.', weight: 1, effects: { health: -4, smarts: 2 } }
        ]
      },
      {
        label: 'Ask permission first',
        effects: { karma: 4, happiness: 1, smarts: 1 },
        outcomes: [
          { text: 'Permission is granted and an adult helps, which ruins the cool but guarantees the floor holds.', weight: 2, effects: { happiness: 3, karma: 3 } },
          { text: 'Permission is denied for "insurance reasons." You learn that the word insurance is a magic wall.', weight: 1, effects: { happiness: -2, smarts: 2 } }
        ]
      },
      {
        label: 'Turn it into a business',
        effects: { smarts: 2, money: 25, karma: -2 },
        outcomes: [
          { text: 'You charge twenty-five cents for entry and sell snacks. The clubhouse is popular and deeply illegal.', weight: 2, effects: { money: 30, smarts: 1 } },
          { text: 'You charge admission before building the clubhouse. This is called a presale. A neighbour reports you.', weight: 1, effects: { money: 15, karma: -3, happiness: -1 } }
        ]
      }
    ]
  },
  {
    id: 'child_report_card',
    bracket: 'child',
    minAge: 8,
    maxAge: 12,
    weight: 2,
    title: 'Report Card Situation',
    prompt: 'Your report card contains a grade you would rather not discuss. A pen is nearby. History is watching.',
    choices: [
      {
        label: 'Forge it',
        effects: { money: 10, karma: -8, smarts: 1 },
        outcomes: [
          { text: 'You alter one grade with a careful pen stroke. It works for nine days and one parent-teacher conference.', weight: 2, effects: { happiness: -3, karma: -4, money: 10 } },
          { text: 'The forgery is spotted instantly because you changed a C to an F by accident. A rare failure of direction.', weight: 1, effects: { happiness: -5, karma: -3 } }
        ]
      },
      {
        label: 'Hand it over honestly',
        effects: { karma: 6, happiness: -2, smarts: 1 },
        outcomes: [
          { text: 'Your parents are disappointed but calm. A study plan is made. The study plan has a chart and everything.', weight: 2, effects: { karma: 4, smarts: 3, happiness: -1 } },
          { text: 'The honest delivery is appreciated so much that you are lectured for forty minutes on integrity.', weight: 1, effects: { karma: 5, happiness: -3 } }
        ]
      },
      {
        label: 'Lose the report card',
        effects: { happiness: 1, karma: -3, smarts: -1 },
        outcomes: [
          { text: 'You claim it fell into a storm drain. The school simply prints another one and delivers it to your parents.', weight: 2, effects: { happiness: -3, karma: -2 } },
          { text: 'Your parents find it in your shoe within the hour. The investigation is brief and humiliating.', weight: 1, effects: { happiness: -4, karma: -4 } }
        ]
      }
    ]
  },
  {
    id: 'child_lost_in_store',
    bracket: 'child',
    minAge: 4,
    maxAge: 9,
    weight: 2,
    title: 'Lost in the Store',
    prompt: 'You have lost your parent in a large supermarket. You are currently in the aisle with the mops.',
    choices: [
      {
        label: 'Stand still and wait',
        effects: { happiness: -2, smarts: 2, health: 1 },
        outcomes: [
          { text: 'You wait by the mops with admirable discipline. A parent returns in four minutes and calls it a lesson.', weight: 2, effects: { happiness: 1, smarts: 2 } },
          { text: 'You stand still for twenty-five minutes studying the mop packaging. It is the most detailed literature you have ever read.', weight: 1, effects: { smarts: 1, happiness: -3 } }
        ]
      },
      {
        label: 'Find an employee',
        effects: { karma: 2, smarts: 3, happiness: 2 },
        outcomes: [
          { text: 'An employee makes an announcement over the loudspeaker. Your full name is read aloud to the entire store.', weight: 2, effects: { happiness: 2, smarts: 2 } },
          { text: 'The employee is a teenager who is clearly far more lost than you. You end up comforting him.', weight: 1, effects: { happiness: 3, karma: 2 } }
        ]
      },
      {
        label: 'Wander and explore',
        effects: { happiness: 3, health: -2, smarts: 1 },
        outcomes: [
          { text: 'You discover the frozen section and a new sense of independence. Your parent discovers you by the ice cream.', weight: 2, effects: { happiness: 3 } },
          { text: 'You wander into the stockroom and find a corridor of mystery. Security finds you. Security is not amused.', weight: 1, effects: { happiness: -2, health: -1 } }
        ]
      }
    ]
  },
  {
    id: 'child_glasses',
    bracket: 'child',
    minAge: 7,
    maxAge: 12,
    weight: 2,
    once: true,
    title: 'First Glasses',
    prompt: 'A vision test has revealed that you have been guessing about the world. Glasses are now prescribed.',
    choices: [
      {
        label: 'Wear them with pride',
        effects: { looks: 1, smarts: 3, happiness: 2 },
        outcomes: [
          { text: 'The world has edges now. You see individual leaves and the whole back row of the classroom. Education improves.', weight: 2, effects: { smarts: 3, happiness: 3 } },
          { text: 'You wear them consistently and get called a professor. You are eight. It fits.', weight: 1, effects: { smarts: 2, looks: 1, happiness: 2 } }
        ]
      },
      {
        label: 'Hide them in your bag',
        effects: { smarts: -3, health: -2, happiness: -1 },
        outcomes: [
          { text: 'You spend a year squinting and copying the wrong answers from the wrong board. Your grades notice.', weight: 2, effects: { smarts: -3, health: -2 } },
          { text: 'You break the frames in the bag within a week. Now you must explain both the breakage and the hiding.', weight: 1, effects: { happiness: -3, money: -50 } }
        ]
      },
      {
        label: 'Ask for cool frames',
        effects: { looks: 2, money: -60, happiness: 2 },
        outcomes: [
          { text: 'You pick frames that cost more than the eye exam. They are worth it. You look like someone with a podcast.', weight: 2, effects: { looks: 3, money: -60, happiness: 2 } },
          { text: 'The frames are sold out and you get the standard pair. You decorate them with stickers and become a character.', weight: 1, effects: { looks: 1, happiness: 1, money: -30 } }
        ]
      }
    ]
  },
  {
    id: 'child_lost_shoe',
    bracket: 'child',
    minAge: 5,
    maxAge: 11,
    weight: 2,
    title: 'The Lost Shoe',
    prompt: 'You have returned from school with one shoe. The other shoe is somewhere in a building that now feels enormous.',
    choices: [
      {
        label: 'Retrace your steps',
        effects: { smarts: 1, health: 2, happiness: 1 },
        outcomes: [
          { text: 'You walk back across the field in a single shoe and find it under a bench. The pilgrimage is complete.', weight: 2, effects: { smarts: 1, health: 1, happiness: 3 } },
          { text: 'You retrace your steps and find three shoes. None of them are yours, but you have options now.', weight: 1, effects: { smarts: 2, happiness: 1 } }
        ]
      },
      {
        label: 'Claim it was stolen',
        effects: { happiness: 1, karma: -3 },
        outcomes: [
          { text: 'You file an emotional report with the teacher, who writes "lost shoe" on a form in a tone you can hear.', weight: 2, effects: { happiness: -1, karma: -1 } },
          { text: 'A classmate is questioned at length and eventually produces your shoe. Everyone learns something about honesty.', weight: 1, effects: { happiness: -3, karma: -4 } }
        ]
      },
      {
        label: 'Wear one shoe forever',
        effects: { looks: -2, happiness: 2, health: -1 },
        outcomes: [
          { text: 'You hop through the day with dignity. Someone asks if it is a new sport. You say yes.', weight: 2, effects: { happiness: 3, looks: -1 } },
          { text: 'You spend a week in mismatched shoes and become a minor figure of intrigue at lunch.', weight: 1, effects: { happiness: 2, looks: -2, health: -1 } }
        ]
      }
    ]
  },
  {
    id: 'child_pocket_money',
    bracket: 'child',
    minAge: 7,
    maxAge: 12,
    weight: 3,
    title: 'Pocket Money',
    prompt: 'Your parents have offered payment in exchange for chores. The word "chores" was never defined and is doing a lot of work.',
    choices: [
      {
        label: 'Take the deal',
        effects: { money: 25, health: 1, karma: 2 },
        outcomes: [
          { text: 'You wash four dishes and are paid in coins. The coins go straight into a savings jar with a label.', weight: 2, effects: { money: 30, smarts: 1 } },
          { text: 'The deal expands until you are effectively running the household. Your hourly rate is a small disaster.', weight: 1, effects: { money: 20, health: -1, happiness: -1 } }
        ]
      },
      {
        label: 'Negotiate a higher rate',
        effects: { smarts: 3, money: 40, happiness: 1 },
        outcomes: [
          { text: 'You argue that labour demands compensation and get a raise. Your parents call it "the boardroom."', weight: 2, effects: { money: 45, smarts: 2, happiness: 2 } },
          { text: 'Your negotiation is rejected on the grounds that you already live here for free. Hard to argue.', weight: 1, effects: { smarts: 2, happiness: -1 } }
        ]
      },
      {
        label: 'Refuse on principle',
        effects: { happiness: 3, karma: -2, money: -10 },
        outcomes: [
          { text: 'You refuse and spend the afternoon in a chair. The chair is comfortable and the principle is excellent.', weight: 2, effects: { happiness: 4, karma: -1 } },
          { text: 'You refuse and the chores are reassigned to your sibling, who complains for a year and a half.', weight: 1, effects: { happiness: 1, karma: -3 } }
        ]
      }
    ]
  },
  /* ------------------------------------------------------------------- teen */
  {
    id: 'teen_part_time_job',
    bracket: 'teen',
    minAge: 14,
    maxAge: 17,
    weight: 3,
    title: 'Part-Time Job Offer',
    prompt: 'A local cafe will hire you to work weekends. The apron is bright orange and the pay is technically money.',
    choices: [
      {
        label: 'Take the job',
        effects: { money: 300, happiness: -1, smarts: 1, health: -1 },
        outcomes: [
          { text: 'You learn to make a latte and to fear the morning rush. Your first paycheque feels like a coronation.', weight: 2, effects: { money: 300, happiness: 2, smarts: 1 } },
          { text: 'You work six shifts and quit after a customer asks for a "warm iced coffee." You are not ready for paradox.', weight: 1, effects: { money: 120, happiness: -2, health: -1 } }
        ]
      },
      {
        label: 'Negotiate for more',
        effects: { happiness: 2, smarts: 2, money: 150 },
        outcomes: [
          { text: 'You ask for more money and get it, mostly because the manager is desperate. Confidence is currency.', weight: 2, effects: { money: 200, smarts: 2, happiness: 3 } },
          { text: 'The manager laughs warmly and offers you a free pastry instead. You accept. The pastry is stale.', weight: 1, effects: { happiness: -1 } }
        ]
      },
      {
        label: 'Decline and study',
        effects: { smarts: 4, money: -20, happiness: 1 },
        outcomes: [
          { text: 'You use the free weekends to study. Your grades climb. Your wallet does not.', weight: 2, effects: { smarts: 4, happiness: 1 } },
          { text: 'You decline the job and spend every weekend playing games. It is a great choice for happiness and a terrible one for the exam.', weight: 1, effects: { smarts: -1, happiness: 4 } }
        ]
      }
    ]
  },
  {
    id: 'teen_college_apps',
    bracket: 'teen',
    minAge: 15,
    maxAge: 17,
    weight: 3,
    once: true,
    title: 'College Applications',
    prompt: 'The university application essay asks you to describe a challenge. Your browser history is one option.',
    choices: [
      {
        label: 'Write something sincere',
        effects: { smarts: 3, happiness: 2 },
        outcomes: [
          { text: 'You write about a real struggle and an admissions officer reads it twice, which is basically fame.', weight: 2, effects: { smarts: 4, happiness: 3 } },
          { text: 'Your sincere essay is about your hamster. It is genuinely moving. The reader has questions about the hamster.', weight: 1, effects: { smarts: 2, happiness: 2 } }
        ]
      },
      {
        label: 'Exaggerate wildly',
        effects: { happiness: 1, karma: -4, smarts: -1 },
        outcomes: [
          { text: 'You claim to have founded a nonprofit. They request a website. You produce a website. The website is a single page.', weight: 2, effects: { happiness: -1, karma: -3 } },
          { text: 'The exaggeration is so absurd it loops back around to charming. You are accepted out of curiosity.', weight: 1, effects: { happiness: 4, karma: -2 } }
        ]
      },
      {
        label: 'Apply everywhere',
        effects: { smarts: 1, happiness: -2, money: -80 },
        outcomes: [
          { text: 'Fifteen applications, fifteen fees, one acceptance. College admissions is mathematically cruel.', weight: 2, effects: { money: -80, smarts: 2 } },
          { text: 'You are waitlisted by eleven schools. Being average is a consistent, reliable outcome.', weight: 1, effects: { happiness: -3, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'teen_sat_day',
    bracket: 'teen',
    minAge: 15,
    maxAge: 17,
    weight: 2,
    title: 'Exam Morning',
    prompt: 'The standardized test is in three hours and you have prepared by having a strong opinion about it.',
    choices: [
      {
        label: 'Cram everything',
        effects: { smarts: 4, health: -3, happiness: -1 },
        outcomes: [
          { text: 'You memorise vocabulary on the bus. One word sticks, and it is perfect, and it saves your essay.', weight: 2, effects: { smarts: 4, happiness: 1 } },
          { text: 'You cram, sleep through your alarm, and arrive seventeen minutes late. The test does not care about your effort.', weight: 1, effects: { smarts: -2, health: -3, happiness: -4 } }
        ]
      },
      {
        label: 'Sleep and trust yourself',
        effects: { health: 2, smarts: 1 },
        outcomes: [
          { text: 'You sleep beautifully and test calmly. Your score reflects your actual ability and your actual ability has improved.', weight: 2, effects: { smarts: 2, health: 2 } },
          { text: 'You sleep beautifully and forget which section you are in. You carefully answer a reading passage as poetry.', weight: 1, effects: { smarts: -1, happiness: -2 } }
        ]
      },
      {
        label: 'Prepare a lucky pencil',
        effects: { happiness: 2, smarts: 1, karma: 1 },
        outcomes: [
          { text: 'The pencil is sharp and the vibes are excellent. You leave the exam feeling like you deserve a lifestyle.', weight: 2, effects: { happiness: 3 } },
          { text: 'The lucky pencil snaps on question two. You spend the rest of the test grieving it as though it were present.', weight: 1, effects: { happiness: -3, smarts: -1 } }
        ]
      }
    ]
  },
  {
    id: 'teen_first_crush',
    bracket: 'teen',
    minAge: 13,
    maxAge: 17,
    weight: 3,
    title: 'First Crush',
    prompt: 'You have developed an enormous crush on someone who sits two rows ahead and has never spoken to you.',
    choices: [
      {
        label: 'Talk to them',
        effects: { happiness: 3, looks: 1, health: 1 },
        outcomes: [
          { text: 'You say hello. They say hello back. Both of you then walk away in opposite directions, satisfied forever.', weight: 2, effects: { happiness: 5, looks: 1 } },
          { text: 'You attempt a joke and it lands awkwardly but loudly. They laugh with you. It is possibly at you.', weight: 1, effects: { happiness: 3, karma: -1 } }
        ]
      },
      {
        label: 'Stare silently',
        effects: { happiness: 1, looks: -1, smarts: -1 },
        outcomes: [
          { text: 'You spend three months staring with dedication. They eventually move seats and the whole room notices.', weight: 2, effects: { happiness: -3, looks: -2 } },
          { text: 'Your staring is interpreted as deep thought. You gain a reputation for being intense and mysterious. It is not true.', weight: 1, effects: { happiness: 2, looks: 1 } }
        ]
      },
      {
        label: 'Have a friend deliver a note',
        effects: { happiness: 2, karma: 1, smarts: 1 },
        outcomes: [
          { text: 'The note is delivered and answered. Both messages are extremely formal. It is a diplomatic exchange.', weight: 2, effects: { happiness: 4 } },
          { text: 'Your friend delivers the note to the wrong person, who is delighted. You now have an unexpected situation.', weight: 1, effects: { happiness: -1, karma: -1, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'teen_peer_pressure',
    bracket: 'teen',
    minAge: 14,
    maxAge: 17,
    weight: 3,
    title: 'Party Pressure',
    prompt: 'The group chat is unanimous about going somewhere you have a bad feeling about. Four people have already sent thumbs up.',
    choices: [
      {
        label: 'Go along',
        effects: { happiness: 2, health: -4, karma: -3 },
        outcomes: [
          { text: 'You spend the night standing near a wall, holding something you do not want. It is the worst party of your life.', weight: 2, effects: { happiness: -2, health: -3, karma: -2 } },
          { text: 'It goes fine, some people get sick, and you leave early. Nobody remembers and you keep the memory anyway.', weight: 1, effects: { happiness: 2, health: -2 } }
        ]
      },
      {
        label: 'Say no',
        effects: { happiness: -1, karma: 4, smarts: 1 },
        outcomes: [
          { text: 'You say no and leave the chat. Nobody texts for two days, then everything returns to normal.', weight: 2, effects: { happiness: 1, karma: 3 } },
          { text: 'You say no and are labelled "the responsible one," a nickname that follows you through two schools.', weight: 1, effects: { happiness: -2, karma: 4 } }
        ]
      },
      {
        label: 'Suggest something else',
        effects: { happiness: 3, smarts: 2, karma: 3 },
        outcomes: [
          { text: 'You propose a bowling alley. Everyone agrees instantly. The group needs a plan and you become the plan.', weight: 2, effects: { happiness: 4, smarts: 2 } },
          { text: 'You propose a movie, which is rejected, then accepted, then ruined by a person who talks through it.', weight: 1, effects: { happiness: -1, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'teen_fake_id',
    bracket: 'teen',
    minAge: 16,
    maxAge: 17,
    weight: 1,
    title: 'The Questionable Card',
    prompt: 'Someone in the group has a card with your face and an age you have not yet achieved. It is laminated and everything.',
    choices: [
      {
        label: 'Use it to buy juice',
        effects: { happiness: 3, karma: -5, smarts: 1 },
        outcomes: [
          { text: 'You use the fake card to buy a completely ordinary smoothie. The risk is enormous and the reward is fruit.', weight: 2, effects: { happiness: 3, karma: -2 } },
          { text: 'The cashier looks at the card far too long, then sells you orange juice. You leave with your heart rate at 180.', weight: 1, effects: { happiness: 2, health: -2, karma: -3 } }
        ]
      },
      {
        label: 'Destroy it',
        effects: { karma: 5, happiness: -1, smarts: 1 },
        outcomes: [
          { text: 'You tear up the card and throw it away. The group calls you a police officer. You keep the moral high ground.', weight: 2, effects: { karma: 4, happiness: 1 } },
          { text: 'You tear it up dramatically and a corner is swept into a vent. The drama is acknowledged and appreciated.', weight: 1, effects: { karma: 3, looks: 1 } }
        ]
      },
      {
        label: 'Return it to its owner',
        effects: { karma: 3, happiness: 1, smarts: -1 },
        outcomes: [
          { text: 'You return the card and everyone quietly discovers this is not the first fake identity in the group.', weight: 2, effects: { karma: 3, smarts: 1 } },
          { text: 'The owner denies ever having the card. You now own it and are deeply uncomfortable.', weight: 1, effects: { happiness: -2, karma: -1 } }
        ]
      }
    ]
  },
  {
    id: 'teen_band_practice',
    bracket: 'teen',
    minAge: 14,
    maxAge: 17,
    weight: 2,
    title: 'Band Practice',
    prompt: 'Your band has three members, two instruments, and a shared dream of playing a school dance.',
    choices: [
      {
        label: 'Practise for real',
        effects: { smarts: 2, happiness: 3, health: -1 },
        outcomes: [
          { text: 'After six rehearsals you can play a whole song. It is one song, but it is yours and it is recognisable.', weight: 2, effects: { happiness: 4, smarts: 1 } },
          { text: 'The drummer quits after an argument over tempo. You now have a band of two and a very slow song.', weight: 1, effects: { happiness: -2, smarts: 1 } }
        ]
      },
      {
        label: 'Write a diss track',
        effects: { happiness: 4, karma: -4, looks: -1 },
        outcomes: [
          { text: 'Your song about a rival band circulates widely. Two teachers pretend not to have heard it. They have heard it.', weight: 2, effects: { happiness: 4, karma: -3 } },
          { text: 'The track is a huge local hit and completely misinterprets a person who was nothing but nice to you.', weight: 1, effects: { happiness: 2, karma: -5, looks: -1 } }
        ]
      },
      {
        label: 'Sell the instruments',
        effects: { money: 120, happiness: -2, karma: -2 },
        outcomes: [
          { text: 'You sell the gear and buy a safer hobby. The band never gets to say goodbye to itself.', weight: 2, effects: { money: 120, happiness: -2 } },
          { text: 'You sell only the amplifier. The band continues acoustically, quietly and badly, forever.', weight: 1, effects: { money: 60, happiness: 1 } }
        ]
      }
    ]
  },
  {
    id: 'teen_sports_tryouts',
    bracket: 'teen',
    minAge: 13,
    maxAge: 17,
    weight: 2,
    title: 'Tryout Day',
    prompt: 'The school team is holding tryouts. You have been preparing by owning excellent shoes.',
    choices: [
      {
        label: 'Go all-out',
        effects: { health: 2, happiness: 2, looks: 1 },
        outcomes: [
          { text: 'You make the team as a substitute. The bench is cold but the jersey is real and you wear it to dinner.', weight: 2, effects: { health: 3, happiness: 4, looks: 1 } },
          { text: 'You pull a hamstring in the first drill. The coach writes something down and pats your shoulder gently.', weight: 1, effects: { health: -4, happiness: -3 } }
        ]
      },
      {
        label: 'Play safe and tidy',
        effects: { smarts: 2, happiness: 1, health: 1 },
        outcomes: [
          { text: 'You play without risks and without mistakes. The coach respects it and the crowd does not notice you at all.', weight: 2, effects: { smarts: 2, health: 1 } },
          { text: 'The safe play is so safe the coach asks you to demonstrate it to the younger kids instead.', weight: 1, effects: { happiness: 2, karma: 2 } }
        ]
      },
      {
        label: 'Skip tryouts entirely',
        effects: { happiness: 1, health: -2, smarts: 1 },
        outcomes: [
          { text: 'You spend the afternoon at home. The team wins without you, which is fine and also somehow devastating.', weight: 2, effects: { happiness: -2 } },
          { text: 'Your absence is noticed by exactly one person, who assumes you moved away. You do not correct them.', weight: 1, effects: { happiness: 1, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'teen_driving_test',
    bracket: 'teen',
    minAge: 16,
    maxAge: 17,
    weight: 3,
    title: 'Driving Test',
    prompt: 'Today you will attempt to prove to a stranger that you can be trusted with a two-tonne machine.',
    choices: [
      {
        label: 'Be calm and correct',
        effects: { smarts: 2, happiness: 3, money: -60 },
        outcomes: [
          { text: 'You pass on the first try. You parallel park with such confidence that the examiner nods before the engine is off.', weight: 2, effects: { happiness: 4, smarts: 2, money: -60 } },
          { text: 'You pass, but knock a cone during the final turn. The examiner writes a note you will never see.', weight: 1, effects: { happiness: 2, money: -60 } }
        ]
      },
      {
        label: 'Show off a little',
        effects: { looks: 1, health: -3, karma: -3, money: -60 },
        outcomes: [
          { text: 'You take a corner with style. The examiner takes the wheel with less style but more survival instinct.', weight: 2, effects: { happiness: -3, health: -2, money: -60 } },
          { text: 'The manoeuvre is impressive and completely unnecessary. The examiner says "we do not need that" seven times.', weight: 1, effects: { looks: 1, happiness: 1 } }
        ]
      },
      {
        label: 'Rehearse the route',
        effects: { smarts: 3, happiness: 2, money: -80 },
        outcomes: [
          { text: 'You take lessons on the exact route and pass easily. It is technically learning and technically cheating yourself.', weight: 2, effects: { smarts: 3, happiness: 3, money: -80 } },
          { text: 'The route changes the morning of the test. Your rehearsed route is now a story about how things change.', weight: 1, effects: { smarts: 1, happiness: -2, money: -80 } }
        ]
      }
    ]
  },
  {
    id: 'teen_prom',
    bracket: 'teen',
    minAge: 16,
    maxAge: 17,
    weight: 3,
    once: true,
    title: 'Prom',
    prompt: 'Prom is in two weeks. You have a wardrobe problem, a date problem, and a budget problem.',
    choices: [
      {
        label: 'Go all in',
        effects: { looks: 4, happiness: 4, money: -220 },
        outcomes: [
          { text: 'You look incredible and dance badly. Three people take photographs that will resurface at your wedding.', weight: 2, effects: { looks: 4, happiness: 5, money: -220 } },
          { text: 'The outfit costs more than your phone and your shoes break up with you at 10 p.m. You finish barefoot.', weight: 1, effects: { happiness: 2, looks: -1, money: -200 } }
        ]
      },
      {
        label: 'Go with a friend',
        effects: { happiness: 3, karma: 2, money: -60 },
        outcomes: [
          { text: 'You and your friend attend as teammates and run the night. Nobody wins prom royalty, everyone wins prom.', weight: 2, effects: { happiness: 4, karma: 2, money: -60 } },
          { text: 'You arrive with a friend and get constantly asked if you are "together." You spend the night denying it.', weight: 1, effects: { happiness: 1, money: -60 } }
        ]
      },
      {
        label: 'Stay home',
        effects: { happiness: -1, smarts: 1, money: 20 },
        outcomes: [
          { text: 'You watch a documentary about glaciers and feel extremely relaxed. There is no photographic evidence of you existing.', weight: 2, effects: { happiness: 2, smarts: 2 } },
          { text: 'Three friends send you videos of the playlist. You feel free and slightly invisible, which is its own kind of prom.', weight: 1, effects: { happiness: -2, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'teen_sneaking_out',
    bracket: 'teen',
    minAge: 14,
    maxAge: 17,
    weight: 2,
    title: 'Sneaking Out',
    prompt: 'The house is quiet. Your friends are outside. The front door has a 4 out of 10 creak score.',
    choices: [
      {
        label: 'Sneak out the window',
        effects: { happiness: 4, health: -2, karma: -4 },
        outcomes: [
          { text: 'You land in a hedge, escape, and return by four. It was a decent night and an outstanding exit.', weight: 2, effects: { happiness: 5, karma: -2 } },
          { text: 'You leave the window open. Your room is invaded by a cat, then by your parents. Both are furious.', weight: 1, effects: { happiness: -4, health: -1, karma: -3 } }
        ]
      },
      {
        label: 'Ask honestly',
        effects: { karma: 4, happiness: 1, smarts: 1 },
        outcomes: [
          { text: 'You ask for permission and get it, with a curfew. Being trusted feels strange and quietly excellent.', weight: 2, effects: { karma: 4, happiness: 2 } },
          { text: 'You ask and get a twenty-minute lecture, then permission, then a second lecture on the way out.', weight: 1, effects: { happiness: -1, karma: 2 } }
        ]
      },
      {
        label: 'Just go to bed',
        effects: { health: 3, happiness: -1 },
        outcomes: [
          { text: 'You sleep nine hours and wake up with clear skin. It is the least interesting decision and the best outcome.', weight: 2, effects: { health: 3, looks: 1 } },
          { text: 'You lie awake listening to your friends text each other about the night you are missing.', weight: 1, effects: { happiness: -3, health: 1 } }
        ]
      }
    ]
  },
  {
    id: 'teen_sibling_blackmail',
    bracket: 'teen',
    minAge: 13,
    maxAge: 17,
    weight: 2,
    title: 'Sibling Leverage',
    prompt: 'Your sibling has found out about something you did. You also know something about them. The standoff begins.',
    choices: [
      {
        label: 'Form an alliance',
        effects: { karma: 5, happiness: 3, smarts: 1 },
        outcomes: [
          { text: 'You agree to mutual silence and become a two-person intelligence agency with excellent snacks.', weight: 2, effects: { karma: 3, happiness: 4 } },
          { text: 'The alliance holds for six days and collapses over a borrowed hoodie. Treaties are fragile.', weight: 1, effects: { happiness: -2, karma: 1 } }
        ]
      },
      {
        label: 'Escalate immediately',
        effects: { karma: -5, happiness: 2, looks: -1 },
        outcomes: [
          { text: 'You reveal their secret to the whole family and watch the domino fall. Both of you are grounded by dinner.', weight: 2, effects: { karma: -4, happiness: -2 } },
          { text: 'The escalation backfires completely because your secret is worse and theirs was made up.', weight: 1, effects: { happiness: -4, karma: -3 } }
        ]
      },
      {
        label: 'Bribe them',
        effects: { money: -50, karma: 1, happiness: 1 },
        outcomes: [
          { text: 'You pay them in cash and chores. The silence is purchased and every bit as durable as you expect.', weight: 2, effects: { money: -50, happiness: 2 } },
          { text: 'They take the money and tell anyway. You have learned the first rule of negotiation the hard way.', weight: 1, effects: { money: -50, happiness: -3, karma: -1 } }
        ]
      }
    ]
  },
  {
    id: 'teen_meme_fame',
    bracket: 'teen',
    minAge: 14,
    maxAge: 17,
    weight: 2,
    title: 'Accidental Meme',
    prompt: 'A photo of you falling off a skateboard has got 40,000 views. The caption is not flattering and is extremely funny.',
    choices: [
      {
        label: 'Lean into it',
        effects: { happiness: 4, looks: 1, money: 60 },
        outcomes: [
          { text: 'You post a follow-up video and the internet decides you are iconic. Three people ask for a photo at a mall.', weight: 2, effects: { happiness: 5, looks: 2, money: 60 } },
          { text: 'You lean in too hard and post eleven more videos. The internet moves on in eleven hours, as is tradition.', weight: 1, effects: { happiness: 1, money: 20 } }
        ]
      },
      {
        label: 'Demand it be deleted',
        effects: { happiness: -3, karma: 1, smarts: 1 },
        outcomes: [
          { text: 'You submit takedown requests and the image spreads faster. Never before has a skateboard been so influential.', weight: 2, effects: { happiness: -4, smarts: 1 } },
          { text: 'The original poster apologises and deletes it. You are now known as the person who got a meme removed.', weight: 1, effects: { happiness: 1, karma: 2 } }
        ]
      },
      {
        label: 'Track down the poster',
        effects: { smarts: 2, happiness: 1, karma: -2 },
        outcomes: [
          { text: 'You identify the poster as a classmate and have an intense conversation by the vending machines.', weight: 2, effects: { smarts: 2, karma: -1 } },
          { text: 'The poster is a bot account with 400 million followers. You cannot reason with it and it does not read messages.', weight: 1, effects: { smarts: 1, happiness: -1 } }
        ]
      }
    ]
  },
  {
    id: 'teen_side_hustle',
    bracket: 'teen',
    minAge: 14,
    maxAge: 17,
    weight: 2,
    title: 'Side Hustle',
    prompt: 'You have an idea: selling custom phone cases with motivational quotes and typos.',
    choices: [
      {
        label: 'Launch the store',
        effects: { smarts: 3, money: 120, health: -1 },
        outcomes: [
          { text: 'You sell forty cases before anyone notices the typos. The typo becomes the brand. Growth continues.', weight: 2, effects: { money: 150, smarts: 2 } },
          { text: 'You sell three cases, all to your mother. She gives them to relatives who think they were purchased new.', weight: 1, effects: { money: 30, happiness: -1 } }
        ]
      },
      {
        label: 'Focus on the typo market',
        effects: { happiness: 2, smarts: 1, karma: -2 },
        outcomes: [
          { text: 'You pivot to typo-based comedy accessories and find a small, devoted audience. Niche is a strategy.', weight: 2, effects: { money: 90, happiness: 3 } },
          { text: 'You accidentally invent a word. People use it. You never explain where it came from.', weight: 1, effects: { happiness: 3, smarts: 1 } }
        ]
      },
      {
        label: 'Give up and study',
        effects: { smarts: 3, money: -20, happiness: -1 },
        outcomes: [
          { text: 'You shut down the store and study. Your grades improve and your inventory sits in a box labelled LATER.', weight: 2, effects: { smarts: 3, money: -20 } },
          { text: 'You shut down the store but keep the spreadsheet. The spreadsheet is now your most successful asset.', weight: 1, effects: { smarts: 2, happiness: 1 } }
        ]
      }
    ]
  },
  {
    id: 'teen_influencer',
    bracket: 'teen',
    minAge: 14,
    maxAge: 17,
    weight: 2,
    title: 'Aspiring Influencer',
    prompt: 'You have 214 followers and a ring light. A brand has offered a discount code in exchange for content.',
    choices: [
      {
        label: 'Accept the brand deal',
        effects: { money: 40, karma: -3, looks: 1 },
        outcomes: [
          { text: 'You promote a product you have never used. It arrives and is terrible. You post twice more anyway.', weight: 2, effects: { money: 40, karma: -3 } },
          { text: 'The discount code earns you twelve dollars and a permanent spot in your own cringe archives.', weight: 1, effects: { money: 12, happiness: -1 } }
        ]
      },
      {
        label: 'Build slowly and honestly',
        effects: { happiness: 3, smarts: 1, looks: 1 },
        outcomes: [
          { text: 'You post consistently and slowly grow a real audience. It takes months and no one moment feels successful.', weight: 2, effects: { happiness: 3, looks: 1, smarts: 1 } },
          { text: 'Your growth stalls at 300 followers for a year. You decide that is fine and mean it eventually.', weight: 1, effects: { happiness: 2, smarts: 1 } }
        ]
      },
      {
        label: 'Delete the account',
        effects: { happiness: 2, health: 2, smarts: 1 },
        outcomes: [
          { text: 'You delete everything and feel a lightness you have not felt since your first phone. Sleep improves.', weight: 2, effects: { happiness: 3, health: 2 } },
          { text: 'You delete the account and quietly restart it three days later with a new handle.', weight: 1, effects: { happiness: 1, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'teen_school_rumor',
    bracket: 'teen',
    minAge: 13,
    maxAge: 17,
    weight: 2,
    title: 'The Rumor',
    prompt: 'A rumour about you is making its way through the school at a speed that suggests excellent infrastructure.',
    choices: [
      {
        label: 'Ignore it',
        effects: { happiness: -2, smarts: 2, health: 1 },
        outcomes: [
          { text: 'You carry on. The rumour dies in nine days. Nobody apologises and nothing is ever mentioned again.', weight: 2, effects: { happiness: 1, smarts: 2 } },
          { text: 'Ignoring it is interpreted as confirmation. The rumour gains lore, chapter and verse.', weight: 1, effects: { happiness: -4, smarts: 1 } }
        ]
      },
      {
        label: 'Confront the source',
        effects: { happiness: 1, health: -1, karma: 1 },
        outcomes: [
          { text: 'You confront the source and it turns out to be a bored kid with a strong imagination. They apologise badly.', weight: 2, effects: { happiness: 3, karma: 2 } },
          { text: 'The confrontation becomes a second rumour, which is arguably worse and considerably more detailed.', weight: 1, effects: { happiness: -3, karma: -1 } }
        ]
      },
      {
        label: 'Start a bigger rumour',
        effects: { karma: -4, happiness: 3, looks: -1 },
        outcomes: [
          { text: 'You spread a story about the vice principal and a hot air balloon. Attention shifts instantly and unhelpfully.', weight: 2, effects: { happiness: 3, karma: -3 } },
          { text: 'Your rumour is too good and gets everywhere. The school holds an assembly about responsible information.', weight: 1, effects: { happiness: 1, karma: -4, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'teen_curfew',
    bracket: 'teen',
    minAge: 13,
    maxAge: 16,
    weight: 2,
    title: 'Curfew Negotiation',
    prompt: 'Your curfew has been set at a time that can only be described as deeply protective.',
    choices: [
      {
        label: 'Present a document',
        effects: { smarts: 3, happiness: 2, karma: 2 },
        outcomes: [
          { text: 'You create a slide deck on trust and responsibility. Your parents extend the curfew by an hour out of respect.', weight: 2, effects: { smarts: 3, happiness: 3 } },
          { text: 'The slide deck is impressive and the answer is no. You have also accidentally trained for a career in consulting.', weight: 1, effects: { smarts: 2, happiness: -1 } }
        ]
      },
      {
        label: 'Break it once',
        effects: { happiness: 3, karma: -3, health: -1 },
        outcomes: [
          { text: 'You are forty minutes late and unpunished. You now believe you have discovered a loophole in reality.', weight: 2, effects: { happiness: 3, karma: -2 } },
          { text: 'You are forty minutes late and your parent is waiting outside. The conversation lasts longer than the outing.', weight: 1, effects: { happiness: -3, karma: -2 } }
        ]
      },
      {
        label: 'Accept the curfew',
        effects: { happiness: -1, health: 2, karma: 2 },
        outcomes: [
          { text: 'You accept it and become an extremely well-rested teenager, which is socially expensive and physically great.', weight: 2, effects: { health: 3, happiness: -1 } },
          { text: 'You accept it, then spend your extra evenings at home learning to cook. Your friends begin visiting for dinner.', weight: 1, effects: { health: 2, happiness: 3, smarts: 1 } }
        ]
      }
    ]
  }
  ,
  {
    id: 'teen_zoo_trip',
    bracket: 'teen',
    minAge: 13,
    maxAge: 16,
    weight: 2,
    title: 'Field Trip',
    prompt: 'The biology field trip involves a bus, a clipboard, and someone bringing a speaker. Two of these will define the day.',
    choices: [
      {
        label: 'Take good notes',
        effects: { smarts: 3, happiness: 1 },
        outcomes: [
          { text: 'You fill twelve pages with careful observations about a bird. The bird does nothing interesting and you record it anyway.', weight: 2, effects: { smarts: 3, happiness: 2 } },
          { text: 'Your notes are excellent and the teacher photographs them for future classes. You are now a teaching resource.', weight: 1, effects: { smarts: 4, happiness: 3 } }
        ]
      },
      {
        label: 'Sit at the back of the bus',
        effects: { happiness: 4, health: -2, karma: -1 },
        outcomes: [
          { text: 'The back of the bus becomes a small society with laws, jokes, and one banned song. Excellent day.', weight: 2, effects: { happiness: 5, karma: -1 } },
          { text: 'The bus driver stops the vehicle to address the back row. Twenty minutes of contented silence follow.', weight: 1, effects: { happiness: -2, health: -1 } }
        ]
      },
      {
        label: 'Feed the animals secretly',
        effects: { happiness: 3, karma: -4, health: -2 },
        outcomes: [
          { text: 'You feed a goat a biscuit and become, briefly, the goat\'s favourite person. Rules appear immediately.', weight: 2, effects: { happiness: 4, karma: -3 } },
          { text: 'You feed the wrong animal and learn a great deal about dietary consequences. A keeper is hereby informed.', weight: 1, effects: { health: -3, happiness: -1, karma: -4 } }
        ]
      }
    ]
  },
  {
    id: 'teen_closet_conflict',
    bracket: 'teen',
    minAge: 13,
    maxAge: 17,
    weight: 2,
    title: 'Closet Conflict',
    prompt: 'Your sibling has worn your favourite jacket without asking. It has returned with a mark that suggests a story nobody will tell.',
    choices: [
      {
        label: 'Retaliate in kind',
        effects: { happiness: 3, karma: -3, looks: -1 },
        outcomes: [
          { text: 'You wear their coat to a muddy event. Justice is served, photographed, and posted in the family group chat.', weight: 2, effects: { happiness: 3, karma: -3 } },
          { text: 'Your retaliation escalates until you own nothing safe. The family has to negotiate an armistice.', weight: 1, effects: { happiness: -2, karma: -2, looks: -1 } }
        ]
      },
      {
        label: 'Establish rules',
        effects: { smarts: 2, karma: 3, happiness: 2 },
        outcomes: [
          { text: 'You produce a written borrowing policy. Your sibling calls you a landlord. They also follow it.', weight: 2, effects: { smarts: 2, karma: 2, happiness: 2 } },
          { text: 'The rules are agreed and broken within 48 hours. The betrayal is somehow worse for being documented.', weight: 1, effects: { happiness: -2, smarts: 1 } }
        ]
      },
      {
        label: 'Let it go',
        effects: { happiness: -1, karma: 4, health: 1 },
        outcomes: [
          { text: 'You say nothing and lend it to them properly the next time. This is either maturity or a weird long game.', weight: 2, effects: { karma: 4, happiness: 2 } },
          { text: 'You let it go and they lose the jacket at a bowl-adjacent establishment two months later.', weight: 1, effects: { happiness: -3, karma: 2 } }
        ]
      }
    ]
  },
  /* ------------------------------------------------------------------ young */
  {
    id: 'young_awful_roommate',
    bracket: 'young',
    minAge: 18,
    maxAge: 24,
    weight: 3,
    title: 'The Roommate',
    prompt: 'Your roommate has not done dishes since a previous geological era. The sink now has a smell with a personality.',
    choices: [
      {
        label: 'Have a calm conversation',
        effects: { happiness: 2, smarts: 2, karma: 3 },
        outcomes: [
          { text: 'You use I-statements and they respond with genuine remorse. A chore chart is created and followed for nine days.', weight: 2, effects: { happiness: 3, smarts: 2 } },
          { text: 'The conversation is calm and the dishes remain. You have achieved respect and no dishes.', weight: 1, effects: { happiness: 1, smarts: 1, health: -1 } }
        ]
      },
      {
        label: 'Passive-aggressive notes',
        effects: { happiness: 3, karma: -3, smarts: 1 },
        outcomes: [
          { text: 'You leave a note that begins "Hello friend" and ends "this is a threat." They do the dishes and never speak to you again.', weight: 2, effects: { happiness: 3, karma: -2 } },
          { text: 'They respond with a longer note in a smaller font. You buy a label maker. The war is now art.', weight: 1, effects: { happiness: 1, karma: -3 } }
        ]
      },
      {
        label: 'Do them yourself',
        effects: { health: 1, happiness: -3, karma: 2 },
        outcomes: [
          { text: 'You clean everything and quietly resent them with the discipline of a professional. They thank you warmly.', weight: 2, effects: { health: 1, happiness: -3, karma: 2 } },
          { text: 'You clean so thoroughly that they now assume a cleaning service comes weekly. You are that service.', weight: 1, effects: { happiness: -4, karma: 1, health: 1 } }
        ]
      }
    ]
  },
  {
    id: 'young_first_lease',
    bracket: 'young',
    minAge: 18,
    maxAge: 26,
    weight: 3,
    once: true,
    title: 'First Lease',
    prompt: 'A landlord is showing you an apartment whose description said "cozy" and whose walls are made of the same material as a cereal box.',
    choices: [
      {
        label: 'Sign immediately',
        effects: { happiness: 3, money: -1200, smarts: -2 },
        outcomes: [
          { text: 'You sign without reading anything. The apartment is loud, the neighbour plays drums, and you are finally on your own.', weight: 2, effects: { happiness: 3, money: -1200, health: -1 } },
          { text: 'You sign and discover the hot water works only on Tuesdays. Tuesday becomes your favourite day.', weight: 1, effects: { happiness: -1, money: -1200, health: -2 } }
        ]
      },
      {
        label: 'Read every line',
        effects: { smarts: 3, happiness: 2, money: -900 },
        outcomes: [
          { text: 'You catch a clause about "aesthetic maintenance fees" and negotiate it out. You feel unstoppable and slightly tired.', weight: 2, effects: { smarts: 3, money: -900, happiness: 2 } },
          { text: 'You read all 34 pages. Your reward is a landlord who respects you and rents you a better unit at the same price.', weight: 1, effects: { smarts: 3, happiness: 3, money: -800 } }
        ]
      },
      {
        label: 'Move back home',
        effects: { money: 200, happiness: -2, health: 1 },
        outcomes: [
          { text: 'You return to your childhood room with your childhood posters. Rent is free and the whole situation is deeply annoying.', weight: 2, effects: { money: 200, happiness: -2, health: 2 } },
          { text: 'You return home and your parents discover they enjoy your company. Budgets are discussed over meals.', weight: 1, effects: { money: 400, happiness: 2, karma: 2 } }
        ]
      }
    ]
  },
  {
    id: 'young_dating_app',
    bracket: 'young',
    minAge: 18,
    maxAge: 29,
    weight: 3,
    title: 'Dating App Disaster',
    prompt: 'Your match insists their profile photos are "a few years old." The gap between photo and reality is roughly twelve years.',
    choices: [
      {
        label: 'Stay for the meal',
        effects: { happiness: 2, smarts: 1, karma: 1 },
        outcomes: [
          { text: 'They are nothing like the photos and also wonderful. You keep talking for three hours about a shared obsession.', weight: 2, effects: { happiness: 4, smarts: 1 } },
          { text: 'The conversation is mostly about their car. Their car is very detailed. The car has a better personality.', weight: 1, effects: { happiness: -2, smarts: 1 } }
        ]
      },
      {
        label: 'Leave politely',
        effects: { happiness: -1, karma: 2, money: -30 },
        outcomes: [
          { text: 'You excuse yourself after the drinks and pay for yours. They text you eleven minutes later asking if you are okay.', weight: 2, effects: { happiness: 1, money: -30, karma: 2 } },
          { text: 'You leave and realise you were in a cafe that charges for water. An expensive evening with no plot.', weight: 1, effects: { happiness: -2, money: -50 } }
        ]
      },
      {
        label: 'Call them out loudly',
        effects: { happiness: 3, looks: -2, karma: -3 },
        outcomes: [
          { text: 'You point out the discrepancy with theatrical accuracy. The whole cafe enjoys it. The date does not.', weight: 2, effects: { happiness: 3, karma: -3 } },
          { text: 'The confrontation is so loud that a waiter intervenes and you are asked to leave before dessert.', weight: 1, effects: { happiness: 1, karma: -4, looks: -2 } }
        ]
      }
    ]
  },
  {
    id: 'young_unpaid_internship',
    bracket: 'young',
    minAge: 19,
    maxAge: 26,
    weight: 2,
    title: 'The Internship',
    prompt: 'An unpaid internship is offering "exposure" and a chance to do work that will matter. The exposure is currently an office with no windows.',
    choices: [
      {
        label: 'Take it',
        effects: { smarts: 4, money: -600, happiness: -2 },
        outcomes: [
          { text: 'You learn an enormous amount and survive on rice. Your boss says "we would hire you if we could," which is a sentence.', weight: 2, effects: { smarts: 4, money: -600, happiness: 1 } },
          { text: 'You spend three months doing data entry and holding coats. The exposure is experiential and entirely unpaid.', weight: 1, effects: { smarts: 2, money: -500, happiness: -3 } }
        ]
      },
      {
        label: 'Negotiate a stipend',
        effects: { happiness: -1, smarts: 3, money: 800 },
        outcomes: [
          { text: 'You ask for travel expenses and get them. It is not enough, but it is more than anyone else in your cohort.', weight: 2, effects: { smarts: 3, money: 800, happiness: 2 } },
          { text: 'You ask and the internship is withdrawn. The company "needs people who are passionate."', weight: 1, effects: { happiness: -5, smarts: 2 } }
        ]
      },
      {
        label: 'Decline, find paid work',
        effects: { money: 1500, smarts: 1, happiness: -1 },
        outcomes: [
          { text: 'You take a boring paid job and save money. Your friends post photos of their exposure and their unpaid long hours.', weight: 2, effects: { money: 1500, smarts: 1 } },
          { text: 'The paid job is at a warehouse and the shifts are brutal, but your savings account becomes real.', weight: 1, effects: { money: 1200, health: -2, happiness: -1 } }
        ]
      }
    ]
  },
  {
    id: 'young_mlm_scheme',
    bracket: 'young',
    minAge: 18,
    maxAge: 29,
    weight: 2,
    title: 'The Opportunity',
    prompt: 'A friend from school wants to add you to her "wealth network." She is wearing a nametag and smiling with terrifying confidence.',
    choices: [
      {
        label: 'Buy the starter kit',
        effects: { money: -300, karma: -3, happiness: -2 },
        outcomes: [
          { text: 'You buy three hundred dollars of products nobody wants. You sell one item to your mother and feel like a genius.', weight: 2, effects: { money: -300, karma: -3, happiness: -3 } },
          { text: 'The starter kit contains motivational tapes and a candle. You sell the candle. The tapes come with you forever.', weight: 1, effects: { money: -280, happiness: -1 } }
        ]
      },
      {
        label: 'Ask for the income report',
        effects: { smarts: 4, karma: 1, happiness: 1 },
        outcomes: [
          { text: 'You ask for the average earnings of a distributor. The conversation ends in nine seconds and your friend unfriends you.', weight: 2, effects: { smarts: 4, happiness: 2 } },
          { text: 'She sends an infographic that proves nothing. You respond with a question. She sends more infographic.', weight: 1, effects: { smarts: 3, happiness: 1 } }
        ]
      },
      {
        label: 'Recruit everyone you know',
        effects: { money: -500, karma: -8, looks: -1 },
        outcomes: [
          { text: 'You invite all your contacts to a hotel conference. Nine people block you. One buys a candle.', weight: 2, effects: { money: -500, karma: -6, happiness: -2 } },
          { text: 'You go all in, lose a friendship and four hundred dollars, and learn the shape of a lesson.', weight: 1, effects: { money: -400, karma: -5, happiness: -3 } }
        ]
      }
    ]
  },
  {
    id: 'young_crypto_fomo',
    bracket: 'young',
    minAge: 19,
    maxAge: 29,
    weight: 2,
    title: 'The Coin Everyone Loves',
    prompt: 'A coin named after a household appliance has risen 900%. Three people at work say you are already late.',
    choices: [
      {
        label: 'Go big',
        effects: { money: -2500, happiness: -2 },
        outcomes: [
          { text: 'You buy at the top with confidence. The coin drops 80% and the appliance metaphor becomes extremely apt.', weight: 2, effects: { money: -2500, happiness: -4 } },
          { text: 'It doubles twice and you sell. You now believe you have a skill. This belief will cost you later.', weight: 1, effects: { money: 2500, happiness: 5 } }
        ]
      },
      {
        label: 'Invest a small amount',
        effects: { money: -200, smarts: 2, happiness: 1 },
        outcomes: [
          { text: 'You put in a token amount and forget the password. The coin triples and you can never claim it.', weight: 2, effects: { money: -200, smarts: 2, happiness: -1 } },
          { text: 'You invest a small amount and sell at a small profit. Moderation is boring and continues to work.', weight: 1, effects: { money: 120, smarts: 2, happiness: 2 } }
        ]
      },
      {
        label: 'Do nothing',
        effects: { smarts: 3, money: 50, karma: 1 },
        outcomes: [
          { text: 'You keep your savings. The coin collapses by Thursday and two coworkers are oddly quiet.', weight: 2, effects: { smarts: 3, money: 50 } },
          { text: 'You do nothing and spend the evening learning what a blockchain is. It is fine. It is mostly just a system.', weight: 1, effects: { smarts: 3, happiness: 1 } }
        ]
      }
    ]
  },
  {
    id: 'young_road_trip',
    bracket: 'young',
    minAge: 18,
    maxAge: 27,
    weight: 2,
    title: 'Road Trip',
    prompt: 'A car, four friends, and a route planned entirely in songs. The fuel gauge is a conversation stopper.',
    choices: [
      {
        label: 'Drive through the night',
        effects: { happiness: 4, health: -3, money: -120 },
        outcomes: [
          { text: 'You arrive at sunrise and everyone falls asleep on a beach in their jeans. A hawk watches. It is perfect.', weight: 2, effects: { happiness: 5, health: -2, money: -120 } },
          { text: 'You drifted off at the wheel for a fraction of a second near a rest stop. The engine us now the loudest advisor.', weight: 1, effects: { health: -4, happiness: -2, money: -150 } }
        ]
      },
      {
        label: 'Make a strict plan',
        effects: { smarts: 2, happiness: 2, money: -80 },
        outcomes: [
          { text: 'You map every stop and pay for everything in one go. The trip is well-run and nobody enjoys the spreadsheet.', weight: 2, effects: { smarts: 2, happiness: 1, money: -80 } },
          { text: 'The spreadsheet proves useful when a bridge closes. Your friends admit that the spreadsheet was love all along.', weight: 1, effects: { smarts: 3, happiness: 3, karma: 2 } }
        ]
      },
      {
        label: 'Abandon the plan halfway',
        effects: { happiness: 4, money: -200, karma: -1 },
        outcomes: [
          { text: 'You change direction on a whim and discover a diner that only serves pie. This becomes the highlight of your twenties.', weight: 2, effects: { happiness: 5, money: -200 } },
          { text: 'The detour takes you to a town whose main attraction closed in 1998. Everyone is extremely polite about the disappointment.', weight: 1, effects: { happiness: -1, money: -150 } }
        ]
      }
    ]
  },
  {
    id: 'young_moving_abroad',
    bracket: 'young',
    minAge: 20,
    maxAge: 29,
    weight: 1,
    once: true,
    title: 'Moving Abroad',
    prompt: 'A job abroad would pay slightly more and require you to be a completely different person in six weeks.',
    choices: [
      {
        label: 'Go',
        effects: { smarts: 5, happiness: 3, money: -1500, karma: 2 },
        outcomes: [
          { text: 'You learn a new language badly and with intensity. Your first month is lonely and your seventh month is glorious.', weight: 2, effects: { smarts: 5, happiness: 5, money: -1500 } },
          { text: 'You move abroad and spend the first week aggressively misunderstanding everything, including a fire drill.', weight: 1, effects: { smarts: 3, happiness: -2, money: -1200 } }
        ]
      },
      {
        label: 'Negotiate a relocation package',
        effects: { smarts: 4, money: 2500, happiness: 1 },
        outcomes: [
          { text: 'You ask for housing and get it. The relocation package is generous because they do not want to lose you.', weight: 2, effects: { smarts: 4, money: 2500, happiness: 3 } },
          { text: 'They offer a slightly bigger salary instead. You take it and pay rent in a currency you cannot pronounce.', weight: 1, effects: { money: 1800, happiness: 1, smarts: 2 } }
        ]
      },
      {
        label: 'Stay close to home',
        effects: { happiness: 2, health: 1, karma: 1 },
        outcomes: [
          { text: 'You stay and your friends stay close. Sunday dinners become a ritual and your mother relaxes.', weight: 2, effects: { happiness: 3, health: 1, karma: 2 } },
          { text: 'You stay and read their emails from abroad for years, always with a mixture of relief and mourning.', weight: 1, effects: { happiness: -1, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'young_nightmare_boss',
    bracket: 'young',
    minAge: 21,
    maxAge: 29,
    weight: 2,
    title: 'Nightmare Boss',
    prompt: 'Your boss has scheduled a meeting to discuss why you left at the exact end of your working hours.',
    choices: [
      {
        label: 'Be efficient and calm',
        effects: { smarts: 3, happiness: 1, health: -1 },
        outcomes: [
          { text: 'You present your output in a clean list and the meeting ends. He now respects you and fears you a little.', weight: 2, effects: { smarts: 3, happiness: 3 } },
          { text: 'You remain calm and he spends forty minutes explaining a personal grievance about bicycles.', weight: 1, effects: { happiness: -3, health: -1, smarts: 2 } }
        ]
      },
      {
        label: 'Push back hard',
        effects: { happiness: 2, karma: -1, health: -2, money: -200 },
        outcomes: [
          { text: 'You firmly say the schedule is fixed and the room goes silent. Your spine feels brand new.', weight: 2, effects: { happiness: 4, karma: 1 } },
          { text: 'You push back and get reassigned to a corner desk next to a printer that beeps all day.', weight: 1, effects: { happiness: -4, health: -2, money: -200 } }
        ]
      },
      {
        label: 'Look for a new job',
        effects: { smarts: 2, money: 400, happiness: 2 },
        outcomes: [
          { text: 'You quietly interview for a month and leave with a better title. Your resignation is 3 sentences long.', weight: 2, effects: { money: 800, smarts: 3, happiness: 4 } },
          { text: 'You spend six months applying and receive one callback, which is an improvement you are willing to call progress.', weight: 1, effects: { smarts: 2, happiness: 1 } }
        ]
      }
    ]
  },
  {
    id: 'young_salary_negotiation',
    bracket: 'young',
    minAge: 21,
    maxAge: 29,
    weight: 3,
    title: 'The Offer',
    prompt: 'You have a job offer with a number on it. The number is surrounded by the word "competitive."',
    choices: [
      {
        label: 'Negotiate',
        effects: { smarts: 3, happiness: 3, money: 2500 },
        outcomes: [
          { text: 'You ask for eight percent more and get four. You feel pleasantly transactional and you celebrate with a good sandwich.', weight: 2, effects: { money: 2500, smarts: 3, happiness: 4 } },
          { text: 'You counter and the recruiter says "let me see what I can do" and then does nothing. The number stays.', weight: 1, effects: { money: 500, smarts: 2, happiness: -1 } }
        ]
      },
      {
        label: 'Accept immediately',
        effects: { happiness: 2, money: 2000, smarts: -1 },
        outcomes: [
          { text: 'You accept within the hour and start Monday. The offer was below market, but your Monday was free.', weight: 2, effects: { money: 2000, happiness: 2 } },
          { text: 'You accept instantly and later learn your coworker makes twenty thousand more for the same task.', weight: 1, effects: { money: 1500, happiness: -4, smarts: 1 } }
        ]
      },
      {
        label: 'Reject it as leverage',
        effects: { happiness: -1, money: 1500, karma: -2 },
        outcomes: [
          { text: 'You reject it hoping for a counter. They counter. It works and everything about you feels like a business magazine.', weight: 2, effects: { money: 2500, happiness: 3 } },
          { text: 'They accept your rejection gracefully and move on. You are unemployed and very brave.', weight: 1, effects: { happiness: -5, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'young_wedding_costs',
    bracket: 'young',
    minAge: 22,
    maxAge: 29,
    weight: 2,
    title: 'Wedding Invitation',
    prompt: 'Your friend is getting married in a destination that requires a flight, a hotel, and a gift that "shows you care."',
    choices: [
      {
        label: 'Go and pay everything',
        effects: { happiness: 3, money: -2400, karma: 4 },
        outcomes: [
          { text: 'You attend, dance badly, and give a speech that makes one aunt cry. Money well spent and then some.', weight: 2, effects: { happiness: 5, money: -2400, karma: 3 } },
          { text: 'The seat is in the back next to a speaker. You hear your own thoughts and pay a thousand dollars to do so.', weight: 1, effects: { happiness: 1, money: -2500 } }
        ]
      },
      {
        label: 'RSVP yes, but cheaply',
        effects: { happiness: 1, money: -400, karma: -2 },
        outcomes: [
          { text: 'You stay in a hostel, arrive slightly damp, and bring an excellent card. Nobody notices and you save fortune.', weight: 2, effects: { money: -400, happiness: 1, smarts: 2 } },
          { text: 'You sleep in your car outside a wedding venue. Something about this seems worth reconsidering.', weight: 1, effects: { money: -200, health: -2, happiness: 1 } }
        ]
      },
      {
        label: 'Decline and send a gift',
        effects: { money: -120, happiness: -1, karma: 1 },
        outcomes: [
          { text: 'You send a thoughtful gift and a note. They call you a week later and talk for an hour, which is better.', weight: 2, effects: { money: -120, karma: 2, happiness: 2 } },
          { text: 'You decline and are placed in the wedding guest hall of shame, a real place with an active group chat.', weight: 1, effects: { happiness: -3, money: -100 } }
        ]
      }
    ]
  },
  {
    id: 'young_stray_cat',
    bracket: 'young',
    minAge: 18,
    maxAge: 29,
    weight: 3,
    title: 'Stray Cat',
    prompt: 'A cat has moved into your stairwell. It has an injured paw and an attitude that suggests it owns the building.',
    choices: [
      {
        label: 'Adopt it',
        effects: { happiness: 5, money: -700, karma: 6, health: 1 },
        outcomes: [
          { text: 'You name the cat after a vegetable. It sleeps on your chest nightly and judges your cooking in silence.', weight: 2, effects: { happiness: 6, money: -700, karma: 5, health: 2 } },
          { text: 'The cat moves in and immediately claims the best chair. You have been approved for cohabitation.', weight: 1, effects: { happiness: 5, money: -600, karma: 4 } }
        ]
      },
      {
        label: 'Call a rescue',
        effects: { karma: 4, happiness: 1, money: -50 },
        outcomes: [
          { text: 'A rescue volunteer collects the cat and thanks you for caring. You feel morally excellent and catless.', weight: 2, effects: { karma: 4, happiness: 2, money: -50 } },
          { text: 'The rescue has a waitlist. They ask if you can foster for "a few days," which becomes four years.', weight: 1, effects: { happiness: 4, money: -300, karma: 3 } }
        ]
      },
      {
        label: 'Leave it food and walk away',
        effects: { karma: 1, happiness: -1, money: -40 },
        outcomes: [
          { text: 'You leave a can of tuna and keep the guilt in a separate pocket of your mind. It goes everywhere with you.', weight: 2, effects: { karma: 1, happiness: -2, money: -40 } },
          { text: 'The cat waits by your door each morning for a month. You hold firm and feel worse with each passing week.', weight: 1, effects: { happiness: -3, karma: 1 } }
        ]
      }
    ]
  },
  {
    id: 'young_quit_no_plan',
    bracket: 'young',
    minAge: 20,
    maxAge: 29,
    weight: 2,
    title: 'Quitting Without a Plan',
    prompt: 'You are considering walking out of your job with no next step and a savings account that is mostly intentions.',
    choices: [
      {
        label: 'Quit today',
        effects: { happiness: 6, money: -2000, health: 2 },
        outcomes: [
          { text: 'You walk out at 11 a.m. with your mug. The first three weeks feel like a holiday, the fourth is a reckoning.', weight: 2, effects: { happiness: 5, money: -2000 } },
          { text: 'You quit with a speech to yourself in the stairwell. It was moving. Nobody else heard it.', weight: 1, effects: { happiness: 4, money: -1500, health: 1 } }
        ]
      },
      {
        label: 'Save first, then quit',
        effects: { smarts: 4, money: 2500, happiness: 2 },
        outcomes: [
          { text: 'You save for six months and leave calmly. The resignation email is short and the next chapter begins on purpose.', weight: 2, effects: { smarts: 4, money: 2500, happiness: 3 } },
          { text: 'You save for eight months, buy a laptop and immediately discover you love doing nothing useful.', weight: 1, effects: { money: 2500, happiness: 3, smarts: 1 } }
        ]
      },
      {
        label: 'Ask for a leave instead',
        effects: { happiness: 3, money: 600, karma: 2, health: 2 },
        outcomes: [
          { text: 'They grant unpaid leave and you use it to sleep and read. You return to the same job with a new face.', weight: 2, effects: { happiness: 3, health: 3, money: -500 } },
          { text: 'They refuse the leave and offer a "growth opportunity" instead. You accept it and feel complicated about that.', weight: 1, effects: { happiness: -1, money: 400 } }
        ]
      }
    ]
  },
  {
    id: 'young_furniture_build',
    bracket: 'young',
    minAge: 18,
    maxAge: 28,
    weight: 2,
    title: 'Flatpack Furniture',
    prompt: 'You have purchased a bookshelf that arrived as 14 pieces, one diagram, and an Allen key.',
    choices: [
      {
        label: 'Follow the diagram exactly',
        effects: { smarts: 2, happiness: 2, health: -1 },
        outcomes: [
          { text: 'The bookshelf is level, sturdy, and holds books. You feel a competence that is completely disproportionate.', weight: 2, effects: { smarts: 3, happiness: 3 } },
          { text: 'You follow it exactly and end up with two identical left sides. The diagram is technically correct and emotionally wrong.', weight: 1, effects: { smarts: 1, happiness: -2 } }
        ]
      },
      {
        label: 'Improvise',
        effects: { happiness: 3, smarts: 1, looks: -1 },
        outcomes: [
          { text: 'You build a shelf that leans artistically. Everyone compliments it and nobody puts anything heavy on it.', weight: 2, effects: { happiness: 3, looks: 1 } },
          { text: 'The shelf collapses in the night with a sound like thunder. You now own a pile of expensive lumber.', weight: 1, effects: { happiness: -3, money: -80 } }
        ]
      },
      {
        label: 'Pay someone to do it',
        effects: { money: -120, happiness: 2, smarts: 1 },
        outcomes: [
          { text: 'A professional builds it in forty minutes while you watch like a child at an aquarium.', weight: 2, effects: { money: -120, happiness: 2 } },
          { text: 'The builder installs it slightly crooked and charges extra for the labour. You live with the tilt and the lesson.', weight: 1, effects: { money: -150, happiness: 1 } }
        ]
      }
    ]
  },
  {
    id: 'young_university_grind',
    bracket: 'young',
    minAge: 18,
    maxAge: 23,
    weight: 3,
    title: 'University Week',
    prompt: 'Three essays, two shifts at work, and one group project where your role is "does everything."',
    choices: [
      {
        label: 'Organise everything',
        effects: { smarts: 4, health: -3, happiness: -1 },
        outcomes: [
          { text: 'You build a schedule, deliver two essays early, and achieve an average grade. Efficiency is its own kind of love.', weight: 2, effects: { smarts: 4, health: -2 } },
          { text: 'You organise other people and forget your own work. The project is beautiful and your own essay is an outline.', weight: 1, effects: { smarts: 2, happiness: -3, health: -2 } }
        ]
      },
      {
        label: 'Drop the group project',
        effects: { happiness: 2, karma: -5, smarts: 2 },
        outcomes: [
          { text: 'You remove yourself from the group chat. Three people send you the same angry paragraph in different fonts.', weight: 2, effects: { happiness: 2, karma: -4 } },
          { text: 'You drop the group project and they submit it without you. It gets the highest grade in the class.', weight: 1, effects: { happiness: -3, karma: -4, smarts: 1 } }
        ]
      },
      {
        label: 'Ask for an extension',
        effects: { happiness: 1, smarts: 1, karma: 1, health: 2 },
        outcomes: [
          { text: 'The tutor grants two days and you use them to sleep and finish the essay. You feel oddly mature.', weight: 2, effects: { health: 2, smarts: 2, happiness: 2 } },
          { text: 'The extension is denied with an automated email that includes a stress-management link.', weight: 1, effects: { happiness: -2, health: -1 } }
        ]
      }
    ]
  }
  ,
  {
    id: 'young_thesis_rebel',
    bracket: 'young',
    minAge: 19,
    maxAge: 25,
    weight: 2,
    title: 'The Professor',
    prompt: 'A professor has marked your essay down for disagreeing with him. His disagreement note is longer than your essay.',
    choices: [
      {
        label: 'Argue the grade',
        effects: { smarts: 4, happiness: 2, karma: 1 },
        outcomes: [
          { text: 'You cite three sources and one precedent. The grade is corrected and he avoids eye contact for a term.', weight: 2, effects: { smarts: 4, happiness: 4 } },
          { text: 'The grade stands and the meeting is repurposed into a lecture about humility. You already know about humility.', weight: 1, effects: { smarts: 2, happiness: -2 } }
        ]
      },
      {
        label: 'Write exactly what he wants',
        effects: { smarts: -1, happiness: -1, money: 100, karma: -2 },
        outcomes: [
          { text: 'You produce an essay that agrees with him in a slightly flattering way. It receives an A and teaches you nothing.', weight: 2, effects: { happiness: -2, karma: -2 } },
          { text: 'You write the approved answer and it feels like a small, well-documented compromise with your soul.', weight: 1, effects: { happiness: -1, smarts: -1 } }
        ]
      },
      {
        label: 'Escalate formally',
        effects: { smarts: 2, happiness: -3, karma: 2, looks: 1 },
        outcomes: [
          { text: 'The committee reviews your case, finds in your favour, and everyone in the department learns your name.', weight: 2, effects: { smarts: 3, happiness: 3, karma: 2 } },
          { text: 'The escalation takes eleven weeks and resolves to "restore goodwill." Nobody restores any goodwill.', weight: 1, effects: { happiness: -4, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'young_bike_stolen',
    bracket: 'young',
    minAge: 18,
    maxAge: 28,
    weight: 2,
    title: 'Bike Theft',
    prompt: 'Your bicycle has vanished from outside a shop. The lock is still there, hanging confidently on the rack.',
    choices: [
      {
        label: 'File a police report',
        effects: { smarts: 2, happiness: -1, karma: 2, money: -100 },
        outcomes: [
          { text: 'You complete a report online in seven minutes. Three years later the bike is found in another city.', weight: 2, effects: { smarts: 2, happiness: 3, karma: 1 } },
          { text: 'The officer is kind and entirely honest: the bike is almost certainly gone. You appreciate the accuracy.', weight: 1, effects: { happiness: -2, smarts: 1 } }
        ]
      },
      {
        label: 'Buy a worse bike',
        effects: { money: -250, happiness: 1, health: 1 },
        outcomes: [
          { text: 'The replacement is heavy and honest and nobody wants to steal it. You have accidentally found a strategy.', weight: 2, effects: { money: -250, health: 2, happiness: 2 } },
          { text: 'The new bike wobbles above a certain speed. You discover the speed immediately and every day after.', weight: 1, effects: { money: -250, health: 1, happiness: -1 } }
        ]
      },
      {
        label: 'Investigate personally',
        effects: { smarts: 2, health: -2, looks: -1, happiness: 2 },
        outcomes: [
          { text: 'You find your bike chained six streets away. You reclaim it with a small, deeply satisfying speech.', weight: 2, effects: { happiness: 4, smarts: 2 } },
          { text: 'You spend a Saturday staking out an alley with a sandwich. The person who leaves with a bike is not the thief.', weight: 1, effects: { health: -2, happiness: -1, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'young_long_distance',
    bracket: 'young',
    minAge: 19,
    maxAge: 29,
    weight: 2,
    title: 'Long Distance',
    prompt: 'You are dating someone six time zones away. The relationship now consists mostly of scheduling.',
    choices: [
      {
        label: 'Commit to the schedule',
        effects: { happiness: 3, health: -2, money: -800 },
        outcomes: [
          { text: 'You set alarms for 6 a.m. calls and become fluent in sleepy conversation. It holds, and it is worth it.', weight: 2, effects: { happiness: 4, health: -2, money: -800 } },
          { text: 'The schedule collapses under real life. You now speak on Sundays and feel like a long-distance landlord.', weight: 1, effects: { happiness: -2, health: -1, money: -500 } }
        ]
      },
      {
        label: 'Meet in the middle',
        effects: { happiness: 4, money: -2000, looks: 1 },
        outcomes: [
          { text: 'You split the cost of a trip and meet somewhere with terrible food and perfect company. A year is decided.', weight: 2, effects: { happiness: 6, money: -2000 } },
          { text: 'The trip is grounded for weather and you spend four days apart in a hotel corridor. The relationship survives on spite.', weight: 1, effects: { happiness: 2, money: -2000, health: -1 } }
        ]
      },
      {
        label: 'End it kindly',
        effects: { happiness: -3, karma: 4, health: 1 },
        outcomes: [
          { text: 'You end it on a call and both of you are honest and sad and adult about it. It takes forty minutes.', weight: 2, effects: { happiness: -2, karma: 4 } },
          { text: 'You end it and feel physically lighter and guilty about feeling lighter. Sleep improves within a week.', weight: 1, effects: { happiness: -1, health: 2, karma: 3 } }
        ]
      }
    ]
  },
  /* ------------------------------------------------------------------ adult */
  {
    id: 'adult_promotion_politics',
    bracket: 'adult',
    minAge: 30,
    maxAge: 60,
    weight: 3,
    title: 'Promotion Politics',
    prompt: 'A promotion is open. Your rival has been visible, agreeable, and is currently copying your ideas in meetings.',
    choices: [
      {
        label: 'Play the game',
        effects: { smarts: 2, money: 4000, karma: -4, happiness: 1 },
        outcomes: [
          { text: 'You compliment the right people and get the title. Your rival congratulates you with the warmth of a freezer.', weight: 2, effects: { money: 5000, smarts: 2, karma: -3 } },
          { text: 'You play politics poorly and the promotion goes to someone in another department entirely.', weight: 1, effects: { happiness: -4, karma: -2 } }
        ]
      },
      {
        label: 'Let the work speak',
        effects: { smarts: 4, happiness: 1, health: -2 },
        outcomes: [
          { text: 'You deliver a project so good that the decision is made for them. It takes eleven weeks and your sleep.', weight: 2, effects: { smarts: 4, money: 3000, happiness: 3 } },
          { text: 'The work is excellent and the promotion goes to your rival anyway. The email uses the word "unfortunately" once.', weight: 1, effects: { smarts: 3, happiness: -5, money: 800 } }
        ]
      },
      {
        label: 'Apply elsewhere',
        effects: { money: 2500, happiness: 3, smarts: 2 },
        outcomes: [
          { text: 'You interview at a competitor and return with an offer. Your company matches it within a day.', weight: 2, effects: { money: 4000, happiness: 3, smarts: 2 } },
          { text: 'You leave for a rival and discover the grass is the same carpet, slightly grayer.', weight: 1, effects: { happiness: -2, money: 1000 } }
        ]
      }
    ]
  },
  {
    id: 'adult_burnout',
    bracket: 'adult',
    minAge: 30,
    maxAge: 60,
    weight: 3,
    title: 'Burnout',
    prompt: 'You have started dreaming about your inbox. The dreams are not pleasant and they are formatted like meetings.',
    choices: [
      {
        label: 'Take real time off',
        effects: { health: 8, happiness: 6, money: -1500 },
        outcomes: [
          { text: 'You take two weeks and do nothing. On day nine you feel a strange sensation later identified as calm.', weight: 2, effects: { health: 8, happiness: 8, money: -1500 } },
          { text: 'You take time off and spend the first week refreshing your inbox. The holiday begins on day eight.', weight: 1, effects: { health: 4, happiness: 3, money: -1200 } }
        ]
      },
      {
        label: 'Push through',
        effects: { health: -9, happiness: -8, money: 3000 },
        outcomes: [
          { text: 'You push through and hit the deadline. Your body files a formal complaint in the form of a twitching eyelid.', weight: 2, effects: { health: -10, money: 3000, happiness: -6 } },
          { text: 'You push through and get a bonus. The bonus is spent on the doctor visit that follows.', weight: 1, effects: { health: -7, money: 2000, happiness: -4 } }
        ]
      },
      {
        label: 'Set firm boundaries',
        effects: { health: 4, happiness: 3, karma: 2, money: -500 },
        outcomes: [
          { text: 'You stop answering emails at 11 p.m. Nothing collapses. Some people seem personally wounded.', weight: 2, effects: { health: 5, happiness: 5, karma: 2 } },
          { text: 'Your boundaries hold and you are quietly removed from the exciting projects. Your sleep improves anyway.', weight: 1, effects: { health: 4, happiness: 1, money: -500 } }
        ]
      }
    ]
  },
  {
    id: 'adult_parenting_chaos',
    bracket: 'adult',
    minAge: 30,
    maxAge: 55,
    weight: 2,
    title: 'Parenting Chaos',
    prompt: 'A small child in your care has just explained, with total confidence, that they are a horse now.',
    choices: [
      {
        label: 'Join the horse',
        effects: { happiness: 6, health: -2, karma: 3 },
        outcomes: [
          { text: 'You spend two hours as a fellow horse. The neighbours see you and respectfully say nothing about it.', weight: 2, effects: { happiness: 7, health: -1, karma: 2 } },
          { text: 'You are a horse named Gerald and the role consumes your entire Saturday. You regret nothing.', weight: 1, effects: { happiness: 5, health: -2 } }
        ]
      },
      {
        label: 'Explain reality',
        effects: { smarts: 1, happiness: -3, karma: 1 },
        outcomes: [
          { text: 'You explain that they are a person. They consider this for a moment and start whinnying quietly. You have lost.', weight: 2, effects: { happiness: -3, smarts: 1 } },
          { text: 'Your explanation is clear and thorough. The child nods gravely and then eats a carrot off the floor.', weight: 1, effects: { happiness: -2, health: 1, karma: 1 } }
        ]
      },
      {
        label: 'Make it a lesson',
        effects: { smarts: 3, happiness: 2, karma: 2 },
        outcomes: [
          { text: 'You use the horse as a teaching tool for biology. The child now explains digestion at strangers.', weight: 2, effects: { smarts: 3, happiness: 3 } },
          { text: 'The lesson is a huge success and the child needs to know everything about horses immediately. Every day. For years.', weight: 1, effects: { smarts: 2, happiness: 2, health: -1 } }
        ]
      }
    ]
  },
  {
    id: 'adult_midlife_crisis',
    bracket: 'adult',
    minAge: 38,
    maxAge: 55,
    weight: 2,
    once: true,
    title: 'Midlife Reckoning',
    prompt: 'You have noticed a motorcycle advertisement and felt something stirring. Your knees have also noticed the advertisement.',
    choices: [
      {
        label: 'Buy the motorcycle',
        effects: { looks: 3, happiness: 4, health: -6, money: -9000 },
        outcomes: [
          { text: 'You ride for a summer and never look cooler. The leather jacket lives in the wardrobe for twenty years after.', weight: 2, effects: { looks: 4, happiness: 5, health: -4, money: -9000 } },
          { text: 'You drop the bike at a stop sign in front of the whole school run. Your knee and your jacket both survive.', weight: 1, effects: { looks: -2, happiness: -2, health: -6, money: -9000 } }
        ]
      },
      {
        label: 'Take up a hobby instead',
        effects: { happiness: 5, smarts: 3, health: 3, money: -900 },
        outcomes: [
          { text: 'You take up pottery and are unexpectedly good. Three mugs survive and one bowl achieves local fame.', weight: 2, effects: { happiness: 5, smarts: 2, health: 2, money: -900 } },
          { text: 'You learn a language and order a coffee in a new country with such confidence that nobody corrects you.', weight: 1, effects: { smarts: 4, happiness: 4, money: -1200 } }
        ]
      },
      {
        label: 'Do nothing about it',
        effects: { smarts: 2, happiness: -2, money: 1500 },
        outcomes: [
          { text: 'You keep the money and the knees. The feeling fades after a few months, replaced by a small unexplained interest in camping.', weight: 2, effects: { smarts: 2, money: 1500, happiness: 1 } },
          { text: 'You do nothing, then spend the money on a nine-hundred-dollar camping chair. Nobody knows why.', weight: 1, effects: { money: -900, happiness: 1 } }
        ]
      }
    ]
  },
  {
    id: 'adult_home_renovation',
    bracket: 'adult',
    minAge: 32,
    maxAge: 60,
    weight: 2,
    title: 'The Renovation',
    prompt: 'You have removed a wall and discovered that a portion of the house was structurally decorative.',
    choices: [
      {
        label: 'Call a professional',
        effects: { money: -8000, health: 2, smarts: 1 },
        outcomes: [
          { text: 'A builder arrives, looks at the hole, and laughs for a long time. He fixes it and charges a mid-size fortune.', weight: 2, effects: { money: -8000, smarts: 1, happiness: 1 } },
          { text: 'The professional discovers a second problem behind the first. The estimate doubles while you watch politely.', weight: 1, effects: { money: -12000, happiness: -3 } }
        ]
      },
      {
        label: 'Fix it yourself',
        effects: { smarts: 3, health: -4, money: -1200 },
        outcomes: [
          { text: 'Your fix holds for three days and yields a strange slope in the floor. Everyone calls it character.', weight: 2, effects: { smarts: 2, health: -3, money: -1200 } },
          { text: 'You nail a beam and the ceiling stops moving. A neighbour inspects it and says "huh." That is praise.', weight: 1, effects: { smarts: 3, happiness: 3, health: -2 } }
        ]
      },
      {
        label: 'Frame the hole as a feature',
        effects: { happiness: 4, looks: -3, money: -300 },
        outcomes: [
          { text: 'You call it an "open-plan archway." Two guests compliment it. You keep a straight face for a whole evening.', weight: 2, effects: { happiness: 4, looks: -2 } },
          { text: 'The draft becomes noticeable in November. Everyone in the house cites the archway as the source of all problems.', weight: 1, effects: { happiness: -3, health: -3, money: -300 } }
        ]
      }
    ]
  },
  {
    id: 'adult_investment_fomo',
    bracket: 'adult',
    minAge: 30,
    maxAge: 60,
    weight: 2,
    title: 'Neighbourhood Tip',
    prompt: 'A neighbour says he has "inside information" about a company that makes a flavour of drink nobody buys.',
    choices: [
      {
        label: 'Invest heavily',
        effects: { money: -12000, happiness: -3, smarts: -1 },
        outcomes: [
          { text: 'The company is later described by regulators as "an idea." Your money is now an idea too.', weight: 2, effects: { money: -12000, happiness: -4 } },
          { text: 'The stock rises twenty percent and you sell. Your neighbour asks for a cut and you pretend not to hear.', weight: 1, effects: { money: 9000, happiness: 4, karma: -2 } }
        ]
      },
      {
        label: 'Research first',
        effects: { smarts: 4, money: 500, happiness: 2 },
        outcomes: [
          { text: 'You read their filings for an hour. The filings are mostly a photograph of a man. You invest nothing.', weight: 2, effects: { smarts: 4, money: 500, happiness: 2 } },
          { text: 'The research shows a real product and real revenue. You invest modestly and make modest, unexciting money.', weight: 1, effects: { money: 2500, smarts: 3 } }
        ]
      },
      {
        label: 'Tell him it is a scam',
        effects: { karma: 4, happiness: 1, looks: -1 },
        outcomes: [
          { text: 'He takes it badly, then loses money anyway, then apologises for four years with his garden produce.', weight: 2, effects: { karma: 3, happiness: 2 } },
          { text: 'He accuses you of negativity and hosts a barbecue you are not invited to. The barbecue is a neighbourhood event.', weight: 1, effects: { karma: 2, happiness: -2, looks: -1 } }
        ]
      }
    ]
  },
  {
    id: 'adult_lawn_dispute',
    bracket: 'adult',
    minAge: 30,
    maxAge: 64,
    weight: 2,
    title: 'The Lawn Dispute',
    prompt: 'Your neighbour has painted a small strip of grass white to indicate a property line. The strip is his border, your shrub, and a declaration of war.',
    choices: [
      {
        label: 'Escalate with topiary',
        effects: { happiness: 4, looks: -1, karma: -3, money: -200 },
        outcomes: [
          { text: 'You sculpt your hedge into a shape that only he will understand as an insult. The street decides it is art.', weight: 2, effects: { happiness: 4, karma: -2 } },
          { text: 'You purchase seventeen garden gnomes pointing in his direction. He buys a spotlight. Someone calls the council.', weight: 1, effects: { happiness: 2, money: -200, karma: -3 } }
        ]
      },
      {
        label: 'Invite him for a drink',
        effects: { karma: 6, happiness: 4, health: 1 },
        outcomes: [
          { text: 'Two hours later you are laughing about his fence. The white line stays, but it becomes a joke instead of a border.', weight: 2, effects: { karma: 5, happiness: 6 } },
          { text: 'He brings up the shrub eleven times. You drink slowly and learn the true meaning of endurance.', weight: 1, effects: { happiness: -1, karma: 2, health: 1 } }
        ]
      },
      {
        label: 'Move the shrub',
        effects: { happiness: -1, karma: 3, money: 100 },
        outcomes: [
          { text: 'You move the shrub two feet. He thanks you loudly at the shopping centre and everyone is baffled.', weight: 2, effects: { karma: 3, happiness: 2 } },
          { text: 'The shrub dies from the move. The new gap becomes famous across the entire street.', weight: 1, effects: { happiness: -3, karma: 1 } }
        ]
      }
    ]
  },
  {
    id: 'adult_jury_duty',
    bracket: 'adult',
    minAge: 30,
    maxAge: 64,
    weight: 2,
    title: 'Jury Duty',
    prompt: 'You have been selected for jury duty. The case involves a man and a trampoline and has already lasted four years.',
    choices: [
      {
        label: 'Take it seriously',
        effects: { smarts: 3, karma: 4, happiness: -2, money: 300 },
        outcomes: [
          { text: 'You take notes for six days and become the person the other jurors look to. It is oddly the proudest you have ever been.', weight: 2, effects: { smarts: 4, karma: 4, happiness: 2, money: 300 } },
          { text: 'You are sequestered in a hotel with bad air conditioning and a hotdog machine, and no reason to remain.', weight: 1, effects: { happiness: -3, health: -1, money: 300 } }
        ]
      },
      {
        label: 'Get dismissed',
        effects: { happiness: 3, karma: -2, money: -100 },
        outcomes: [
          { text: 'You announce an unsupportable opinion about trampolines. The judge thanks you and sends you home happy.', weight: 2, effects: { happiness: 4, karma: -2 } },
          { text: 'Your dismissal technique fails and you are made foreperson, which requires a reading aloud voice you do not own.', weight: 1, effects: { happiness: -2, smarts: 2 } }
        ]
      },
      {
        label: 'Negotiate with your employer',
        effects: { smarts: 3, money: 500, happiness: 1 },
        outcomes: [
          { text: 'Your employer keeps paying you during service. You attend with unmatched serenity and excellent notes.', weight: 2, effects: { money: 700, smarts: 3, happiness: 2 } },
          { text: 'The employer says jury duty is unpaid and suggests you "see how it goes." You see, and it is a week of pay.', weight: 1, effects: { money: -800, happiness: -2, karma: 2 } }
        ]
      }
    ]
  },
  {
    id: 'adult_cooking_disaster',
    bracket: 'adult',
    minAge: 30,
    maxAge: 64,
    weight: 2,
    title: 'Dinner Party',
    prompt: 'You are hosting a dinner party for twelve and the oven has just made a concerning clicking noise with a small flame.',
    choices: [
      {
        label: 'Order everything secretly',
        effects: { money: -400, happiness: 4, looks: 1 },
        outcomes: [
          { text: 'You plate delivery food onto your own dishes at the front door. Nobody suspects and someone asks for the recipe.', weight: 2, effects: { money: -400, happiness: 5, looks: 1 } },
          { text: 'The delivery arrives late and with a receipt taped to the bag. Your friend says nothing and knows everything.', weight: 1, effects: { money: -400, happiness: -2, karma: -1 } }
        ]
      },
      {
        label: 'Serve the burnt food proudly',
        effects: { happiness: 3, health: -1, looks: -1 },
        outcomes: [
          { text: 'You describe it as "charred with intent." Two guests nod. One guest asks for more, which is either love or politeness.', weight: 2, effects: { happiness: 4, health: -1 } },
          { text: 'The dish tastes like a fireplace. Everyone eats it with the quiet determination of a team in overtime.', weight: 1, effects: { happiness: 1, health: -2 } }
        ]
      },
      {
        label: 'Turn it into a group activity',
        effects: { happiness: 6, karma: 3, money: -150 },
        outcomes: [
          { text: 'You pivot to letting everyone cook their own dinner. It becomes chaos, then tradition, then a monthly event.', weight: 2, effects: { happiness: 7, karma: 2, money: -150 } },
          { text: 'The group activity reveals that none of your friends can cook either. You end up ordering food together at midnight.', weight: 1, effects: { happiness: 4, money: -200, karma: 1 } }
        ]
      }
    ]
  },
  {
    id: 'adult_family_reunion',
    bracket: 'adult',
    minAge: 30,
    maxAge: 64,
    weight: 2,
    title: 'Family Reunion',
    prompt: 'The family reunion is this weekend and someone has made a seating chart. The seating chart has a strategy.',
    choices: [
      {
        label: 'Attend and be neutral',
        effects: { happiness: 3, karma: 4, smarts: 1 },
        outcomes: [
          { text: 'You spend the afternoon defusing two arguments and being called "the sensible one." Afterwards you are toasted.', weight: 2, effects: { happiness: 4, karma: 3 } },
          { text: 'You stay neutral so effectively that both sides accuse you of siding with the other one.', weight: 1, effects: { happiness: -2, karma: 2 } }
        ]
      },
      {
        label: 'Bring up the inheritance',
        effects: { happiness: -2, karma: -6, money: 1200 },
        outcomes: [
          { text: 'The conversation collapses. You leave with a scorched earth, a meal in a container, and one aunt\'s favour.', weight: 2, effects: { happiness: -3, karma: -5, money: 1200 } },
          { text: 'Your question turns out to be the one everyone wanted answered. The argument becomes useful and very loud.', weight: 1, effects: { happiness: 2, karma: -2, money: 500 } }
        ]
      },
      {
        label: 'Skip it entirely',
        effects: { happiness: 2, health: 2, karma: -3 },
        outcomes: [
          { text: 'You spend the afternoon alone, eating a meal of your own choosing. It is the calmest Sunday of the year.', weight: 2, effects: { happiness: 4, health: 2 } },
          { text: 'You skip it and are discussed at length by people who cannot pronounce your job title.', weight: 1, effects: { happiness: -1, karma: -3 } }
        ]
      }
    ]
  },
  {
    id: 'adult_local_celebrity',
    bracket: 'adult',
    minAge: 30,
    maxAge: 64,
    weight: 1,
    title: 'Local Celebrity',
    prompt: 'Your face has appeared in the local newspaper for something you did that was either heroic or extremely strange.',
    choices: [
      {
        label: 'Do interviews',
        effects: { looks: 2, happiness: 4, money: 300, karma: -1 },
        outcomes: [
          { text: 'You lean into it and get recognised at the pharmacy. The fame is local, precisely sized, and delightful.', weight: 2, effects: { happiness: 5, looks: 2, money: 300 } },
          { text: 'The interview goes badly and the article uses one phrase of yours out of context for a year.', weight: 1, effects: { happiness: -2, looks: 1, money: 100 } }
        ]
      },
      {
        label: 'Live quietly',
        effects: { happiness: 2, health: 1, karma: 2 },
        outcomes: [
          { text: 'You decline all offers and the attention passes to someone with a more photogenic story. Peace resumes.', weight: 2, effects: { happiness: 3, health: 1 } },
          { text: 'You decline interviews and the story grows. Local fame is a small balloon that will not deflate.', weight: 1, effects: { happiness: 1, looks: -1 } }
        ]
      },
      {
        label: 'Cash in hard',
        effects: { money: 2500, looks: -2, karma: -3 },
        outcomes: [
          { text: 'You sell t-shirts with your own face on them. Fourteen people buy one, and two of them are related to you.', weight: 2, effects: { money: 2500, looks: -2 } },
          { text: 'You launch a brand and it does surprisingly well in the town and nowhere else on earth.', weight: 1, effects: { money: 4000, happiness: 2, karma: -2 } }
        ]
      }
    ]
  },
  {
    id: 'adult_charity_gala',
    bracket: 'adult',
    minAge: 32,
    maxAge: 64,
    weight: 2,
    title: 'Charity Gala',
    prompt: 'You have been invited to a charity gala. Tickets cost as much as a used car and the dress code is "black tie, but fun."',
    choices: [
      {
        label: 'Attend and donate generously',
        effects: { money: -6000, karma: 8, looks: 3, happiness: 4 },
        outcomes: [
          { text: 'You donate a serious amount and are listed in the programme in a font that respects it. It feels better than the car.', weight: 2, effects: { money: -6000, karma: 7, looks: 3, happiness: 5 } },
          { text: 'You donate and are placed next to a couple who discuss a yacht for ninety minutes. A real yacht.', weight: 1, effects: { money: -5000, karma: 4, happiness: -1 } }
        ]
      },
      {
        label: 'Attend and give very little',
        effects: { money: -900, karma: -2, looks: 2, happiness: 2 },
        outcomes: [
          { text: 'You eat enormous value in canapes and donate the minimum. You leave full and morally ambiguous.', weight: 2, effects: { money: -900, karma: -2, happiness: 3 } },
          { text: 'You are identified as the smallest donor by a discreet app. The discretion is not that discreet.', weight: 1, effects: { happiness: -2, looks: -1, money: -900 } }
        ]
      },
      {
        label: 'Skip and volunteer instead',
        effects: { karma: 6, happiness: 3, health: 1 },
        outcomes: [
          { text: 'You spend Saturday sorting donations instead of wearing a bow tie. You meet better people and one very good dog.', weight: 2, effects: { karma: 6, happiness: 4, health: 1 } },
          { text: 'The gala photos are beautiful and your Saturday was a warehouse. You feel righteous and left out in equal parts.', weight: 1, effects: { karma: 4, happiness: -2 } }
        ]
      }
    ]
  },
  {
    id: 'adult_hot_sauce_challenge',
    bracket: 'adult',
    minAge: 30,
    maxAge: 64,
    weight: 1,
    title: 'Hot Sauce Challenge',
    prompt: 'A hot sauce challenge has been proposed at a work lunch. The waiver is one page and concernsingly specific.',
    choices: [
      {
        label: 'Take the challenge',
        effects: { happiness: 4, health: -7, looks: 2, karma: 1 },
        outcomes: [
          { text: 'You finish the sauce and are celebrated for two weeks. For three days, you can taste only metal and regret.', weight: 2, effects: { happiness: 5, health: -6, looks: 2 } },
          { text: 'You finish the sauce and cry in a bathroom. When you return, everyone applauds. The applause is genuine.', weight: 1, effects: { happiness: 3, health: -8, looks: 1 } }
        ]
      },
      {
        label: 'Bow out gracefully',
        effects: { happiness: -1, smarts: 2, karma: 1 },
        outcomes: [
          { text: 'You decline and order a mild soup. Your colleague takes the challenge and spends the afternoon in the car park.', weight: 2, effects: { smarts: 2, happiness: 2 } },
          { text: 'You decline and are named the team\'s "sensible friend," which is a nickname with a permanent register.', weight: 1, effects: { happiness: -1, smarts: 1 } }
        ]
      },
      {
        label: 'Cheat with a milk chaser',
        effects: { happiness: 3, health: -1, karma: -3 },
        outcomes: [
          { text: 'You hide milk in a coffee cup and win with flawless technique. Nobody suspects and one person respects you deeply.', weight: 2, effects: { happiness: 4, health: -1, karma: -2 } },
          { text: 'Your milk is discovered mid-challenge. A PowerPoint slide about your cheating is shown at the next team meeting.', weight: 1, effects: { happiness: -3, karma: -3, looks: -1 } }
        ]
      }
    ]
  },
  {
    id: 'adult_buy_a_boat',
    bracket: 'adult',
    minAge: 34,
    maxAge: 64,
    weight: 1,
    once: true,
    title: 'The Boat',
    prompt: 'A colleague has convinced you that owning a boat is a lifestyle. He has not mentioned the word marina fees once.',
    choices: [
      {
        label: 'Buy the boat',
        effects: { happiness: 7, money: -30000, health: 2, looks: 2 },
        outcomes: [
          { text: 'You buy a small boat named after your worst decision. It is glorious for two summers and expensive forever.', weight: 2, effects: { happiness: 8, money: -30000, health: 2, looks: 2 } },
          { text: 'The boat develops a leak on the fourth trip. You learn how to bail using a bucket, then using a smaller bucket.', weight: 1, effects: { happiness: -2, money: -28000, health: -3 } }
        ]
      },
      {
        label: 'Rent one instead',
        effects: { happiness: 4, money: -1800, health: 2 },
        outcomes: [
          { text: 'You rent a boat for a weekend and return it without worry. You feel clever and slightly smug for years.', weight: 2, effects: { happiness: 5, money: -1800, health: 2 } },
          { text: 'The rental breaks down in the middle of a lake. You are towed back by teenagers in a faster boat.', weight: 1, effects: { happiness: 2, money: -1800, looks: -1 } }
        ]
      },
      {
        label: 'Buy the boat, then sell it',
        effects: { money: -6000, happiness: 1, smarts: 2 },
        outcomes: [
          { text: 'You buy a boat, own it for eleven days, and sell it for a small loss. This is called research.', weight: 2, effects: { money: -6000, smarts: 2, happiness: 1 } },
          { text: 'The boat sells for more than you paid because the buyer likes the name. You profit from a mistake.', weight: 1, effects: { money: 2000, happiness: 3, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'adult_book_club',
    bracket: 'adult',
    minAge: 30,
    maxAge: 64,
    weight: 2,
    title: 'Book Club',
    prompt: 'You have joined a book club. On the first night, four people admit they did not finish the book and one adjudicates books with a gavel.',
    choices: [
      {
        label: 'Actually read it',
        effects: { smarts: 4, happiness: 3, karma: 2 },
        outcomes: [
          { text: 'You finish and have opinions. The gavel is used in your favour twice. Membership becomes a small, real joy.', weight: 2, effects: { smarts: 4, happiness: 4, karma: 1 } },
          { text: 'You read it deeply and discover it was a book about fruit. Nobody else is ready for the fruit discussion.', weight: 1, effects: { smarts: 3, happiness: 1 } }
        ]
      },
      {
        label: 'Bluff your way through',
        effects: { happiness: 2, smarts: -2, karma: -3 },
        outcomes: [
          { text: 'You offer a "character-driven, thematically rich" take. The gavel pauses. You are somehow the expert now.', weight: 2, effects: { happiness: 3, karma: -2 } },
          { text: 'Someone asks about the final chapter and you invent it. The invention is better than the actual ending.', weight: 1, effects: { happiness: 1, smarts: 1, karma: -2 } }
        ]
      },
      {
        label: 'Bring wine instead of reading',
        effects: { happiness: 4, health: -3, looks: 1, karma: 2 },
        outcomes: [
          { text: 'You become the member everyone likes and nobody respects. Twelve weeks of excellent evenings.', weight: 2, effects: { happiness: 5, health: -2, looks: 1 } },
          { text: 'The group votes to alternate wine and book nights. You are now the reason a book club has a wine problem.', weight: 1, effects: { happiness: 3, health: -4 } }
        ]
      }
    ]
  }
  ,
  {
    id: 'adult_school_run',
    bracket: 'adult',
    minAge: 30,
    maxAge: 52,
    weight: 2,
    title: 'School Run',
    prompt: 'You have been asked to help at the school bake sale. The brief contains the phrase "no store-bought items" and a veiled warning.',
    choices: [
      {
        label: 'Bake properly',
        effects: { happiness: 3, money: -80, smarts: 1, karma: 2 },
        outcomes: [
          { text: 'You bake at 11 p.m. and produce forty identical cookies. They sell out and your child gains social capital.', weight: 2, effects: { happiness: 4, money: -80, karma: 2 } },
          { text: 'The oven disagrees with the recipe and your cookies are a geological formation. The cake stall appreciates the aesthetics.', weight: 1, effects: { happiness: -1, money: -80, health: -1 } }
        ]
      },
      {
        label: 'Buy and repackage',
        effects: { happiness: 2, karma: -2, money: -40 },
        outcomes: [
          { text: 'You transfer supermarket cookies into a tin and add a handwritten label. Nobody questions the label.', weight: 2, effects: { happiness: 3, karma: -2 } },
          { text: 'A supermarket sticker survives on a cookie. A parent points it out in the group chat with a single emoji.', weight: 1, effects: { happiness: -3, karma: -3 } }
        ]
      },
      {
        label: 'Donate cash instead',
        effects: { money: -120, karma: 3, happiness: 2 },
        outcomes: [
          { text: 'You write a donation and take a plate of supermarket dessert anyway. The school gets money and you get out.', weight: 2, effects: { money: -120, karma: 2, happiness: 2 } },
          { text: 'The donation is larger than the whole sale and is announced with a microphone. You leave before the applause ends.', weight: 1, effects: { money: -120, karma: 4, happiness: 1 } }
        ]
      }
    ]
  },
  {
    id: 'adult_appliance_dies',
    bracket: 'adult',
    minAge: 30,
    maxAge: 64,
    weight: 2,
    title: 'The Appliance',
    prompt: 'The washing machine has died mid-cycle with a full drum and a message on the display that is just two letters.',
    choices: [
      {
        label: 'Attempt repairs',
        effects: { smarts: 3, health: -2, money: -100 },
        outcomes: [
          { text: 'You find a video, take five screws out, and clear a small sock from a serious place. It runs perfectly.', weight: 2, effects: { smarts: 4, happiness: 4, money: -100 } },
          { text: 'Your repair adds a new sound and a new problem. The repair now costs more than the machine\'s original value.', weight: 1, effects: { health: -2, happiness: -3, money: -200 } }
        ]
      },
      {
        label: 'Call a repair service',
        effects: { money: -450, happiness: 2, smarts: 1 },
        outcomes: [
          { text: 'A technician arrives in four minutes, fixes everything, and advises against washing shoes. You nod and will wash shoes.', weight: 2, effects: { money: -450, happiness: 3 } },
          { text: 'The technician diagnoses the machine, then charges for the diagnosis, then says it is not worth fixing.', weight: 1, effects: { money: -500, happiness: -2 } }
        ]
      },
      {
        label: 'Use a laundrette forever',
        effects: { money: -800, happiness: -1, health: 1 },
        outcomes: [
          { text: 'You become a laundrette regular and learn the politics of the three working dryers. It is a lifestyle.', weight: 2, effects: { happiness: 3, money: -800 } },
          { text: 'You spend a year folding clothes in a fluorescent-lit room and have never been more hydrated.', weight: 1, effects: { money: -700, health: 1, happiness: -2 } }
        ]
      }
    ]
  },
  {
    id: 'adult_gym_membership',
    bracket: 'adult',
    minAge: 30,
    maxAge: 60,
    weight: 2,
    title: 'Gym Membership',
    prompt: 'You have a gym membership that has been charged monthly since a period of your life now referred to as "before."',
    choices: [
      {
        label: 'Actually go',
        effects: { health: 8, happiness: 3, looks: 2, money: -500 },
        outcomes: [
          { text: 'You go three mornings a week and become insufferable about it for two months. Your health notices.', weight: 2, effects: { health: 8, looks: 3, happiness: 5, money: -500 } },
          { text: 'You go twice and pull something. A trainer asks if you have ever exercised before, with visible concern.', weight: 1, effects: { health: -3, happiness: 1, money: -500 } }
        ]
      },
      {
        label: 'Cancel the membership',
        effects: { money: 600, health: -2, smarts: 1 },
        outcomes: [
          { text: 'You cancel over the phone with a representative who reads from a script about journeys. You hold firm.', weight: 2, effects: { money: 600, happiness: 3, smarts: 1 } },
          { text: 'The cancellation requires two phone calls and a letter posted to an address inside the gym itself.', weight: 1, effects: { money: 400, happiness: 1 } }
        ]
      },
      {
        label: 'Buy equipment for home',
        effects: { money: -1200, health: 4, looks: 1 },
        outcomes: [
          { text: 'You buy a treadmill and use it exactly twelve times. It becomes the finest clothes rack in the neighbourhood.', weight: 2, effects: { money: -1200, health: 2 } },
          { text: 'You buy weights and use them while watching television. It is undignified and it genuinely works.', weight: 1, effects: { money: -1200, health: 5, looks: 1 } }
        ]
      }
    ]
  },
  /* ----------------------------------------------------------------- senior */
  {
    id: 'senior_retirement_hobby',
    bracket: 'senior',
    minAge: 65,
    maxAge: 90,
    weight: 3,
    title: 'Retirement Hobby',
    prompt: 'You have retired and discovered that time is a substance that must now be shaped into something.',
    choices: [
      {
        label: 'Take up woodwork',
        effects: { happiness: 5, smarts: 2, health: 1, money: -600 },
        outcomes: [
          { text: 'You build a birdhouse that is genuinely good. Three neighbours order one and you become a limited-edition brand.', weight: 2, effects: { happiness: 6, smarts: 2, money: 300 } },
          { text: 'You build a birdhouse with a removable roof and a complex warranty. The birds are not interested.', weight: 1, effects: { happiness: 3, smarts: 2, money: -600 } }
        ]
      },
      {
        label: 'Start a walking group',
        effects: { happiness: 4, health: 5, karma: 4 },
        outcomes: [
          { text: 'Six people join, then twenty. You have accidentally created the most reliable institution in the town.', weight: 2, effects: { happiness: 6, health: 5, karma: 3 } },
          { text: 'You create a walking group and spend most of the first year explaining where the group walks.', weight: 1, effects: { happiness: 2, health: 3, karma: 2 } }
        ]
      },
      {
        label: 'Reorganise everything in the house',
        effects: { happiness: 2, health: -2, smarts: 1, karma: -2 },
        outcomes: [
          { text: 'Every item gets a label. Your family visits and is quietly horrified by the label maker\'s new authority.', weight: 2, effects: { happiness: 3, smarts: 2 } },
          { text: 'You reorganise the kitchen so thoroughly that nobody can make tea. A formal memo is left on the counter.', weight: 1, effects: { happiness: -1, karma: -2, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'senior_bingo_feud',
    bracket: 'senior',
    minAge: 65,
    maxAge: 100,
    weight: 3,
    title: 'Bingo Feud',
    prompt: 'A rival at the community hall claims you missed a number. You did not. The room has divided into two camps.',
    choices: [
      {
        label: 'Appeal to authority',
        effects: { happiness: 2, karma: 2, smarts: 1 },
        outcomes: [
          { text: 'The hall committee reviews the card and rules in your favour. The rival concedes with a look that promises winter.', weight: 2, effects: { happiness: 4, karma: 2 } },
          { text: 'The committee rules against you to keep the peace. You accept this, loudly, for eight minutes.', weight: 1, effects: { happiness: -3, karma: 1 } }
        ]
      },
      {
        label: 'Start your own bingo night',
        effects: { happiness: 5, karma: 2, money: -300 },
        outcomes: [
          { text: 'Your rival\'s bingo night loses half its crowd to yours. Your numbers are called louder and with better staging.', weight: 2, effects: { happiness: 6, karma: 1, money: -300 } },
          { text: 'Your new bingo night is popular but the venue charges for chairs. There is an accounting problem.', weight: 1, effects: { happiness: 3, money: -500 } }
        ]
      },
      {
        label: 'Pretend it never happened',
        effects: { happiness: 1, karma: 3, health: 1 },
        outcomes: [
          { text: 'You buy the rival a cup of tea and say nothing. The feud dissolves into a friendship that lasts nine years.', weight: 2, effects: { happiness: 4, karma: 4, health: 1 } },
          { text: 'You pretend nothing happened and your rival treats the silence as a confession and mentions it weekly.', weight: 1, effects: { happiness: -2, karma: 2 } }
        ]
      }
    ]
  },
  {
    id: 'senior_grandkids',
    bracket: 'senior',
    minAge: 65,
    maxAge: 95,
    weight: 3,
    requires: function (game) {
      return !!(game && game.children && game.children.length);
    },
    title: 'The Grandchildren',
    prompt: 'A small grandchild has asked you what the world was like before the internet. You have to answer carefully.',
    choices: [
      {
        label: 'Tell them everything',
        effects: { happiness: 6, karma: 4, health: 1 },
        outcomes: [
          { text: 'You describe dial-up, waiting for songs on the radio, and a world with fewer screens. They listen for forty minutes.', weight: 2, effects: { happiness: 7, karma: 3 } },
          { text: 'You get carried away and describe a world with no phones. The grandchild asks how you survived. You have no answer.', weight: 1, effects: { happiness: 4, karma: 2 } }
        ]
      },
      {
        label: 'Invent a better version',
        effects: { happiness: 5, karma: -2, smarts: 1 },
        outcomes: [
          { text: 'You tell them you had pet dinosaurs. They repeat it at school with total confidence. Nobody corrects them.', weight: 2, effects: { happiness: 6, smarts: 1 } },
          { text: 'The story is too convincing and their teacher requests a parent meeting. You attend and confirm nothing.', weight: 1, effects: { happiness: 3, karma: -2 } }
        ]
      },
      {
        label: 'Hand them your phone',
        effects: { happiness: 3, health: -1, karma: -1 },
        outcomes: [
          { text: 'You hand over your phone and are shown four apps you did not know existed. You feel ancient and educated.', weight: 2, effects: { happiness: 4, smarts: 2 } },
          { text: 'They rearrange your entire home screen and install a game about frogs. You keep it for years.', weight: 1, effects: { happiness: 3, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'senior_hip_replacement',
    bracket: 'senior',
    minAge: 66,
    maxAge: 95,
    weight: 2,
    title: 'The Hip',
    prompt: 'A doctor says the word "replacement" and shows you a diagram of a joint that looks like plumbing.',
    choices: [
      {
        label: 'Schedule the surgery',
        effects: { health: 12, happiness: 2, money: -4000 },
        outcomes: [
          { text: 'The surgery works. You walk without wincing for the first time in three years and tell everyone at the shops.', weight: 2, effects: { health: 14, happiness: 5, money: -4000 } },
          { text: 'The recovery takes months and includes a lot of plastic chairs. But by spring you are walking unaided.', weight: 1, effects: { health: 9, happiness: 2, money: -4000 } }
        ]
      },
      {
        label: 'Delay and manage the pain',
        effects: { health: -6, happiness: -2, smarts: 2 },
        outcomes: [
          { text: 'You manage it with exercises and stubbornness. You now know your own limits intimately and mention them socially.', weight: 2, effects: { health: -5, happiness: -2, smarts: 2 } },
          { text: 'You delay too long and the pain takes over. The eventual surgery is harder and the timeline is longer.', weight: 1, effects: { health: -10, happiness: -4 } }
        ]
      },
      {
        label: 'Try alternative remedies',
        effects: { health: -3, money: -900, happiness: 2, karma: 1 },
        outcomes: [
          { text: 'You buy a machine that vibrates and a cream that smells like a meadow. Neither helps and both are lovely.', weight: 2, effects: { health: -2, money: -900, happiness: 3 } },
          { text: 'A neighbour insists on a massage technique involving a wooden spoon. You decline politely. They insist.', weight: 1, effects: { health: -2, happiness: 3, karma: 1 } }
        ]
      }
    ]
  },
  {
    id: 'senior_memoir',
    bracket: 'senior',
    minAge: 65,
    maxAge: 100,
    weight: 2,
    title: 'Memoir',
    prompt: 'You have decided to write your memoirs. So far you have a title and a strong opinion about chapter one.',
    choices: [
      {
        label: 'Write it honestly',
        effects: { happiness: 5, smarts: 3, karma: 4 },
        outcomes: [
          { text: 'You finish 200 pages and give copies to the family. Three relatives stop speaking to you, which means it is good.', weight: 2, effects: { happiness: 5, smarts: 3, karma: 2 } },
          { text: 'The honest version is mostly about a dog and a bus route. It is the best thing anyone in the family has written.', weight: 1, effects: { happiness: 6, smarts: 2, karma: 4 } }
        ]
      },
      {
        label: 'Embellish heavily',
        effects: { happiness: 4, karma: -3, smarts: 1 },
        outcomes: [
          { text: 'In your version you were almost a spy. Readers love it and two old friends request a correction.', weight: 2, effects: { happiness: 5, karma: -3 } },
          { text: 'You accidentally claim to have competed at a national level in a sport you have never played.', weight: 1, effects: { happiness: 2, karma: -2, looks: 1 } }
        ]
      },
      {
        label: 'Never finish it',
        effects: { happiness: 2, smarts: 1, money: -100 },
        outcomes: [
          { text: 'You spend eleven years on the outline and enjoy every minute. The book becomes a familiar, cosy ambition.', weight: 2, effects: { happiness: 4, smarts: 2 } },
          { text: 'You have 400 pages of notes and no pages of book. The notes are alphabetised.', weight: 1, effects: { happiness: 2, smarts: 2, money: -100 } }
        ]
      }
    ]
  },
  {
    id: 'senior_cruise',
    bracket: 'senior',
    minAge: 65,
    maxAge: 95,
    weight: 3,
    title: 'The Cruise',
    prompt: 'A cruise has been booked. The brochure promises "relaxation" and "an on-board family of strangers."',
    choices: [
      {
        label: 'Embrace ship life',
        effects: { happiness: 6, health: 2, looks: 1, money: -6000 },
        outcomes: [
          { text: 'You win the trivia night, and a reputation. By day five you have a designated table and two new enemies.', weight: 2, effects: { happiness: 7, health: 2, money: -6000 } },
          { text: 'You eat four courses a night and learn the true meaning of a mid-afternoon nap at sea.', weight: 1, effects: { happiness: 5, health: -2, money: -5500 } }
        ]
      },
      {
        label: 'Complain about everything',
        effects: { happiness: 3, karma: -4, money: -6000 },
        outcomes: [
          { text: 'You file nine complaints and receive a free upgrade and a steward who avoids your corridor.', weight: 2, effects: { happiness: 4, karma: -3, money: -5000 } },
          { text: 'Your complaints are so thorough that you are invited to evaluate the cruise. You give it two stars.', weight: 1, effects: { happiness: 2, karma: -4, money: -6000 } }
        ]
      },
      {
        label: 'Stay home and save the money',
        effects: { money: 3000, happiness: 1, health: 2 },
        outcomes: [
          { text: 'You stay home and enjoy a quiet two weeks. Your garden thrives and so does your blood pressure.', weight: 2, effects: { money: 3000, happiness: 3, health: 3 } },
          { text: 'You cancel and then spend the fortnight watching a cruise documentary with a strong sense of victory.', weight: 1, effects: { money: 2500, happiness: 2 } }
        ]
      }
    ]
  },
  {
    id: 'senior_garden_wars',
    bracket: 'senior',
    minAge: 65,
    maxAge: 95,
    weight: 2,
    title: 'Garden Wars',
    prompt: 'The neighbour has planted a hedge that will, in fourteen years, entirely block your morning sun.',
    choices: [
      {
        label: 'Plant a taller hedge',
        effects: { happiness: 4, looks: 2, karma: -3, money: -400 },
        outcomes: [
          { text: 'Your hedge is taller within two seasons. It casts a symbolic shadow over the entire street.', weight: 2, effects: { happiness: 5, looks: 1, karma: -2 } },
          { text: 'Your hedge grows well but a bird nesting in it is protected by law. The hedge is now legally untouchable.', weight: 1, effects: { happiness: 2, karma: 2, money: -400 } }
        ]
      },
      {
        label: 'Talk it over',
        effects: { karma: 5, happiness: 3, money: -100 },
        outcomes: [
          { text: 'You agree to share a gardener and split the cost. The hedge becomes a friendly border and a joint project.', weight: 2, effects: { karma: 5, happiness: 5 } },
          { text: 'The conversation is civil and changes nothing. You part with a handshake and a permanent grudge.', weight: 1, effects: { happiness: -2, karma: 2 } }
        ]
      },
      {
        label: 'Write a strongly worded letter',
        effects: { happiness: 3, looks: -1, money: -50 },
        outcomes: [
          { text: 'You write four paragraphs on sunlight, property, and the lessons of history. The reply is one sentence.', weight: 2, effects: { happiness: 3, karma: -1 } },
          { text: 'Your letter is so well-argued that the neighbour frames it. It hangs in the kitchen, mocking you.', weight: 1, effects: { happiness: -2, looks: -1 } }
        ]
      }
    ]
  },
  {
    id: 'senior_found_money',
    bracket: 'senior',
    minAge: 65,
    maxAge: 100,
    weight: 2,
    title: 'Found Money',
    prompt: 'In an old coat pocket you have discovered a folded banknote from a decade you have not thought about since.',
    choices: [
      {
        label: 'Keep it',
        effects: { money: 800, happiness: 2, karma: -1 },
        outcomes: [
          { text: 'You keep it and spend it on something small and unnecessary. The feeling lasts longer than the item.', weight: 2, effects: { money: 800, happiness: 3 } },
          { text: 'You keep it and then cannot remember where you put it. This begins a search that lasts nine months.', weight: 1, effects: { money: 800, happiness: -1 } }
        ]
      },
      {
        label: 'Give it to a grandchild',
        effects: { karma: 6, happiness: 6, money: -800 },
        outcomes: [
          { text: 'You give it to a grandchild who believes it is a treasure. It becomes a treasure. It is framed.', weight: 2, effects: { karma: 5, happiness: 7 } },
          { text: 'The grandchild loses it within an hour to a vending machine. You both agree it was the best possible use.', weight: 1, effects: { happiness: 4, karma: 3 } }
        ]
      },
      {
        label: 'Hand it to the bank',
        effects: { karma: 3, smarts: 2, money: 400 },
        outcomes: [
          { text: 'The bank exchanges it and compliments your honesty. You leave with money and a small feeling of correctness.', weight: 2, effects: { money: 400, karma: 3, happiness: 2 } },
          { text: 'The bank says the note is so old it is barely legal. They accept it with the enthusiasm of a dentist.', weight: 1, effects: { money: 300, smarts: 1 } }
        ]
      }
    ]
  },
  {
    id: 'senior_medicare_forms',
    bracket: 'senior',
    minAge: 65,
    maxAge: 90,
    weight: 3,
    title: 'The Forms',
    prompt: 'A form has arrived about your health coverage. It has 41 pages and requires you to confirm you exist.',
    choices: [
      {
        label: 'Read all 41 pages',
        effects: { smarts: 4, health: 2, happiness: -2 },
        outcomes: [
          { text: 'You read everything, catch a clause that saves you money, and call the helpline. They are impressed.', weight: 2, effects: { smarts: 4, money: 1200, happiness: 1 } },
          { text: 'You read all 41 pages and then discover the wrong form was sent. You start again, calmly and with tea.', weight: 1, effects: { smarts: 3, happiness: -3 } }
        ]
      },
      {
        label: 'Call the helpline',
        effects: { happiness: 1, health: 1, smarts: 1 },
        outcomes: [
          { text: 'You are on hold for 38 minutes and then assisted perfectly in four. A lesson in patience and paperwork.', weight: 2, effects: { smarts: 2, happiness: 3, health: 1 } },
          { text: 'You are transferred four times and then disconnected. You now understand what the phrase "again" means.', weight: 1, effects: { happiness: -4, health: -1 } }
        ]
      },
      {
        label: 'Ask a grandchild for help',
        effects: { happiness: 4, karma: 2, smarts: -1 },
        outcomes: [
          { text: 'A grandchild completes the form in nine minutes and explains it using a sport metaphor. You nod.', weight: 2, effects: { happiness: 5, smarts: 1 } },
          { text: 'The grandchild fills it in with confidence and makes three errors. You will spend the winter correcting them.', weight: 1, effects: { happiness: -2, smarts: 1, karma: 1 } }
        ]
      }
    ]
  },
  {
    id: 'senior_bucket_list',
    bracket: 'senior',
    minAge: 65,
    maxAge: 95,
    weight: 3,
    title: 'Bucket List',
    prompt: 'You have made a bucket list. The first item is skydiving, and the second is "reevaluate skydiving."',
    choices: [
      {
        label: 'Do the skydiving',
        effects: { happiness: 8, health: -4, looks: 1, money: -3000 },
        outcomes: [
          { text: 'You jump. It is terrifying, gorgeous, and filmed. The footage becomes the family\'s favourite thing on earth.', weight: 2, effects: { happiness: 9, health: -4, looks: 1, money: -3000 } },
          { text: 'You jump and love it so much you book another one before landing. The second one happens a month later.', weight: 1, effects: { happiness: 7, health: -3, money: -3000 } }
        ]
      },
      {
        label: 'Pick a safer item',
        effects: { happiness: 5, health: 2, money: -1000 },
        outcomes: [
          { text: 'You choose the hot air balloon and get a sunrise you will describe at least forty times in the next decade.', weight: 2, effects: { happiness: 6, health: 2, money: -1000 } },
          { text: 'The balloon ride is cancelled for wind. You sit in a cafe and have a better afternoon than the balloon.', weight: 1, effects: { happiness: 3, money: -200 } }
        ]
      },
      {
        label: 'Rewrite the list',
        effects: { smarts: 2, happiness: 2, karma: 2 },
        outcomes: [
          { text: 'You rewrite the list to feature lunch with people you love. It is shorter and infinitely more doable.', weight: 2, effects: { happiness: 5, karma: 4 } },
          { text: 'The new list is entirely about snacks and former colleagues. It takes four years and finishes beautifully.', weight: 1, effects: { happiness: 6, karma: 3 } }
        ]
      }
    ]
  },
  {
    id: 'senior_writing_will',
    bracket: 'senior',
    minAge: 70,
    maxAge: 100,
    weight: 2,
    once: true,
    title: 'The Will',
    prompt: 'It is time to write a will. The family is being helpful in the way a group of people with opinions is helpful.',
    choices: [
      {
        label: 'Split everything evenly',
        effects: { karma: 6, happiness: 3, money: -500 },
        outcomes: [
          { text: 'The will is fair, simple, and signed. The lawyer says it is the least dramatic document he has seen this year.', weight: 2, effects: { karma: 6, happiness: 4, money: -500 } },
          { text: 'You write it evenly and immediately hear from three relatives who believe "even" is open to interpretation.', weight: 1, effects: { karma: 3, happiness: -2 } }
        ]
      },
      {
        label: 'Leave it all to a cause',
        effects: { karma: 10, happiness: 5, money: -1000 },
        outcomes: [
          { text: 'You leave a large share to a foundation that rescues dogs. Some relatives are furious and the dogs are not.', weight: 2, effects: { karma: 9, happiness: 6, money: -1000 } },
          { text: 'The charity names a small bench after you. It is near the smell of the sea and it is perfect.', weight: 1, effects: { karma: 8, happiness: 7 } }
        ]
      },
      {
        label: 'Make it a surprise',
        effects: { happiness: 4, karma: -3, looks: 1 },
        outcomes: [
          { text: 'You leave specific objects to specific people with a page of explanations. You will not be present for the reading.', weight: 2, effects: { happiness: 5, karma: -2 } },
          { text: 'You leave the house to the person who visits least. The family will discuss this for at least thirty years.', weight: 1, effects: { happiness: 3, karma: -4 } }
        ]
      }
    ]
  },
  {
    id: 'senior_volunteering',
    bracket: 'senior',
    minAge: 65,
    maxAge: 100,
    weight: 3,
    title: 'Volunteering',
    prompt: 'The local shelter needs help on Thursdays. You have a Thursday and a strong opinion about organisation.',
    choices: [
      {
        label: 'Volunteer weekly',
        effects: { karma: 10, health: 4, happiness: 5, money: -300 },
        outcomes: [
          { text: 'You run the donation room like a small army with excellent filing. It is the most purposeful year of your retirement.', weight: 2, effects: { karma: 9, health: 4, happiness: 6 } },
          { text: 'You volunteer and spend most of the first month redoing the label system. Everyone appreciates it eventually.', weight: 1, effects: { karma: 7, health: 3, happiness: 4, money: -300 } }
        ]
      },
      {
        label: 'Donate money instead',
        effects: { karma: 6, money: -1500, happiness: 2 },
        outcomes: [
          { text: 'You send a cheque and receive a receipt and a thank-you letter signed by someone with excellent handwriting.', weight: 2, effects: { karma: 6, money: -1500, happiness: 3 } },
          { text: 'You send money and later learn it funded a new kettle. The kettle has a plaque. You are oddly happy.', weight: 1, effects: { karma: 4, money: -1000, happiness: 2 } }
        ]
      },
      {
        label: 'Help once and see',
        effects: { health: 1, happiness: 1, karma: 2 },
        outcomes: [
          { text: 'You try one Thursday and do not return. It was not for you, and the soup was honestly not good.', weight: 2, effects: { health: 1, karma: 1 } },
          { text: 'You try one Thursday and are immediately made deputy coordinator. Escape is now organisational.', weight: 1, effects: { karma: 4, happiness: 2, health: 1 } }
        ]
      }
    ]
  },
  {
    id: 'senior_learn_to_paint',
    bracket: 'senior',
    minAge: 65,
    maxAge: 100,
    weight: 2,
    title: 'Painting Class',
    prompt: 'You have signed up for a painting class. Your first canvas is an apology to the concept of trees.',
    choices: [
      {
        label: 'Keep going',
        effects: { happiness: 5, smarts: 3, looks: 1, money: -400 },
        outcomes: [
          { text: 'After a year your paintings improve to the point of being genuinely nice. Two are in a local exhibition.', weight: 2, effects: { happiness: 6, smarts: 2, looks: 1, money: -400 } },
          { text: 'You paint with total freedom and produce a series of aggressive seascapes that the teacher adores.', weight: 1, effects: { happiness: 5, smarts: 3, money: 200 } }
        ]
      },
      {
        label: 'Switch to abstract',
        effects: { happiness: 4, smarts: 1, money: -200 },
        outcomes: [
          { text: 'You discover you cannot paint anything wrong if nothing is expected. The class calls it bold.', weight: 2, effects: { happiness: 5, smarts: 1 } },
          { text: 'Your abstract work is described as "interesting" by four separate people in the same evening.', weight: 1, effects: { happiness: 3, looks: -1 } }
        ]
      },
      {
        label: 'Quit and tell everyone',
        effects: { happiness: 1, karma: -2, smarts: 1 },
        outcomes: [
          { text: 'You explain to anyone who will listen that painting is a scam and brushes are overpriced. Some agree.', weight: 2, effects: { karma: -2, happiness: 2 } },
          { text: 'You quit and the teacher keeps your canvas. It is displayed in the corridor with your name misspelled.', weight: 1, effects: { happiness: 2, looks: -1 } }
        ]
      }
    ]
  },
  {
    id: 'senior_last_marathon',
    bracket: 'senior',
    minAge: 65,
    maxAge: 85,
    weight: 1,
    once: true,
    title: 'One Last Marathon',
    prompt: 'A registration page for a marathon is open. Your knees have submitted a formal objection.',
    choices: [
      {
        label: 'Train properly',
        effects: { health: 10, happiness: 6, money: -600, looks: 2 },
        outcomes: [
          { text: 'You train for six months and finish in a time nobody respects. The medal is the most valuable object you own.', weight: 2, effects: { health: 9, happiness: 8, looks: 2, money: -600 } },
          { text: 'You finish the race and immediately sit on a curb for forty minutes. A stranger gives you a banana and a hug.', weight: 1, effects: { health: 6, happiness: 7, money: -600 } }
        ]
      },
      {
        label: 'Run without training',
        effects: { health: -8, happiness: 4, looks: 1 },
        outcomes: [
          { text: 'You finish, somehow, and spend the next two weeks avoiding stairs and describing the finish line.', weight: 2, effects: { health: -7, happiness: 5, karma: 2 } },
          { text: 'You make it to kilometre nine before your body holds a vote and votes to stop. Medics give you a foil blanket.', weight: 1, effects: { health: -9, happiness: -2, looks: -1 } }
        ]
      },
      {
        label: 'Just watch and cheer',
        effects: { happiness: 3, karma: 4, health: 1 },
        outcomes: [
          { text: 'You stand at kilometre nine shouting encouragement for five hours. You are technically part of the event.', weight: 2, effects: { happiness: 5, karma: 4, health: 1 } },
          { text: 'You cheer so loudly that a runner stops to thank you and never gets to finish. A bittersweet legacy.', weight: 1, effects: { happiness: 3, karma: 2 } }
        ]
      }
    ]
  },
  {
    id: 'senior_senior_discount',
    bracket: 'senior',
    minAge: 65,
    maxAge: 100,
    weight: 2,
    title: 'The Discount',
    prompt: 'A cashier has asked for identification to confirm your senior discount. You are 74 years old and could not look more 74.',
    choices: [
      {
        label: 'Enjoy the compliment',
        effects: { happiness: 5, looks: 2 },
        outcomes: [
          { text: 'You take it as a compliment and tell everyone you meet for the next eleven days. The story improves each time.', weight: 2, effects: { happiness: 6, looks: 2 } },
          { text: 'You enjoy it so much that the queue behind you learns your entire medical history at conversational volume.', weight: 1, effects: { happiness: 4, looks: 1 } }
        ]
      },
      {
        label: 'Produce eleven forms of ID',
        effects: { happiness: 3, looks: -1, money: 20 },
        outcomes: [
          { text: 'You present a driving licence, a library card, and a photograph of your birth announcement. The cashier is delighted.', weight: 2, effects: { happiness: 4, money: 20 } },
          { text: 'Your ID takes so long that the shift changes. The discount is granted out of respect for your commitment.', weight: 1, effects: { happiness: 2, money: 20, smarts: 1 } }
        ]
      },
      {
        label: 'Refuse the discount',
        effects: { karma: 3, looks: 1, happiness: 1, money: -20 },
        outcomes: [
          { text: 'You decline the discount on principle and buy something absurd for a grandchild instead.', weight: 2, effects: { karma: 3, happiness: 3, money: -30 } },
          { text: 'You decline and the cashier, moved, gives you the item for free anyway. Principles can be expensive and cheap.', weight: 1, effects: { karma: 2, happiness: 2 } }
        ]
      }
    ]
  },
  {
    id: 'senior_hearing_aid',
    bracket: 'senior',
    minAge: 65,
    maxAge: 92,
    weight: 2,
    title: 'Hearing Aid',
    prompt: 'You are being fitted for a hearing aid. The specialist keeps whispering numbers at you and writing things down.',
    choices: [
      {
        label: 'Get the best one',
        effects: { health: 6, happiness: 4, money: -2500 },
        outcomes: [
          { text: 'The device is excellent and birds return to your life. You spend an afternoon listening to a tree.', weight: 2, effects: { health: 6, happiness: 6, money: -2500 } },
          { text: 'You can hear your neighbour\'s fridge through a wall. You learn more about your neighbours than you wanted.', weight: 1, effects: { health: 4, happiness: 2, money: -2500 } }
        ]
      },
      {
        label: 'Keep saying "pardon"',
        effects: { health: -3, happiness: -2, karma: -1 },
        outcomes: [
          { text: 'You develop a strong nodding technique that works for approximately 70% of conversations. The other 30% are interesting.', weight: 2, effects: { health: -2, happiness: -1, karma: -2 } },
          { text: 'You nod through a conversation and accidentally agree to host a dinner. Twelve people are coming Saturday.', weight: 1, effects: { happiness: -3, karma: -2 } }
        ]
      },
      {
        label: 'Get a cheap one',
        effects: { health: 3, happiness: 1, money: -400 },
        outcomes: [
          { text: 'The cheap aid whistles when someone near you turns on a light. You use it sparingly and with shame.', weight: 2, effects: { health: 2, happiness: -1, money: -400 } },
          { text: 'The cheap aid requires manual adjustment and becomes a small project. You enjoy the ongoing maintenance.', weight: 1, effects: { health: 3, smarts: 2, money: -400 } }
        ]
      }
    ]
  },
  {
    id: 'senior_old_friend',
    bracket: 'senior',
    minAge: 65,
    maxAge: 100,
    weight: 2,
    title: 'Old Friend',
    prompt: 'An old friend has called after forty years. The first thing he says is your nickname from a job in a different decade.',
    choices: [
      {
        label: 'Meet for lunch',
        effects: { happiness: 7, health: 2, money: -60 },
        outcomes: [
          { text: 'Lunch lasts five hours. Two waiters change shifts and the conversation never loses pace once.', weight: 2, effects: { happiness: 8, health: 2, money: -60 } },
          { text: 'You meet and discover you have almost nothing in common. It is still the best afternoon of the month.', weight: 1, effects: { happiness: 5, money: -60 } }
        ]
      },
      {
        label: 'Talk on the phone',
        effects: { happiness: 4, health: 1 },
        outcomes: [
          { text: 'You talk for ninety minutes and hang up with plans that both of you know will not survive the calendar.', weight: 2, effects: { happiness: 5, health: 1 } },
          { text: 'The call is awkward for eleven minutes and then warm for an hour. Friendship relights like an old fire.', weight: 1, effects: { happiness: 4 } }
        ]
      },
      {
        label: 'Say you are busy',
        effects: { happiness: -2, karma: -2, smarts: 1 },
        outcomes: [
          { text: 'You say you are busy and immediately feel ridiculous, alone, and busy of your own design.', weight: 2, effects: { happiness: -3, karma: -2 } },
          { text: 'You say you are busy and he says of course, and the friendship quietly closes like a book.', weight: 1, effects: { happiness: -4, karma: -2 } }
        ]
      }
    ]
  },
  {
    id: 'senior_electric_bike',
    bracket: 'senior',
    minAge: 65,
    maxAge: 88,
    weight: 2,
    title: 'The Electric Bike',
    prompt: 'An electric bicycle is being demonstrated in the town square. A teenager is watching you look at it and is smirking.',
    choices: [
      {
        label: 'Buy it',
        effects: { happiness: 7, health: 6, money: -1800 },
        outcomes: [
          { text: 'You discover the town again at 15 mph. Three separate shopkeepers ask how the bike is and mean it.', weight: 2, effects: { happiness: 8, health: 6, money: -1800 } },
          { text: 'You ride home with the confidence of a person half your age and the brakes of a bike half your size.', weight: 1, effects: { happiness: 5, health: 3, money: -1800 } }
        ]
      },
      {
        label: 'Test ride then decline',
        effects: { happiness: 3, health: 1, looks: 1 },
        outcomes: [
          { text: 'You test ride, love it, and cycle home on your old bike with quiet resentment toward handlebars.', weight: 2, effects: { happiness: 2, health: 2 } },
          { text: 'You test ride and the teenager says "nice" with no irony. It is the most profound compliment of your decade.', weight: 1, effects: { happiness: 4, looks: 2 } }
        ]
      },
      {
        label: 'Complain about the price',
        effects: { karma: -1, smarts: 1, happiness: 1 },
        outcomes: [
          { text: 'You deliver a speech about the price of things, which lasts nine minutes and impresses nobody in the square.', weight: 2, effects: { happiness: 2, karma: -1 } },
          { text: 'You complain so thoroughly that the shop reduces the price and then you have to decide again.', weight: 1, effects: { smarts: 2, happiness: 1, karma: -2 } }
        ]
      }
    ]
  },
];
