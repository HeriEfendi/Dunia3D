import type { CartoonPose, FaceExpressionId, TalkSequenceStyle } from '../../assets/humanoid'

export interface NpcDialogueChoice {
  label: string
  reply: string
  pose: CartoonPose
  expression: FaceExpressionId
  talkStyle: TalkSequenceStyle
  /** Close the dialogue bubble automatically after showing reply */
  close?: boolean
}

export interface NpcDialogueProfile {
  greeting: string
  pose: CartoonPose
  expression: FaceExpressionId
  talkStyle: TalkSequenceStyle
  choices: NpcDialogueChoice[]
}

export interface AnimalPetReaction {
  label: string
  message: string
  sound: string
  emoji: string
  hopVelocity: number
}

const DEFAULT_NPC_DIALOGUE: NpcDialogueProfile = {
  greeting: 'Halo! Senang bertemu denganmu di sini. Mau ngobrol sebentar?',
  pose: 'greet',
  expression: 'happy',
  talkStyle: 'happy',
  choices: [
    {
      label: 'Tanya kabar',
      reply: 'Kabarku baik sekali! Udara hari ini cocok untuk jalan-jalan keliling desa.',
      pose: 'laugh',
      expression: 'laughing',
      talkStyle: 'happy',
    },
    {
      label: 'Info tempat ini',
      reply: 'Coba lihat sekeliling dan masuk ke bangunan di dekat sini, banyak hal menarik!',
      pose: 'explain',
      expression: 'explaining',
      talkStyle: 'normal',
    },
    {
      label: 'Pamit dulu',
      reply: 'Sampai jumpa lagi! Hati-hati di jalan ya.',
      pose: 'greet',
      expression: 'smile',
      talkStyle: 'happy',
      close: true,
    },
  ],
}

export const NPC_DIALOGUES_BY_NAME: Record<string, NpcDialogueProfile> = {
  'Pak Tani': {
    greeting: 'Selamat datang di Peternakan Utama! Sapi dan dombanya lagi sehat semua.',
    pose: 'greet',
    expression: 'happy',
    talkStyle: 'happy',
    choices: [
      {
        label: 'Kabar ternak?',
        reply: 'Alhamdulillah, semua makan lahap. Jangan lupa tutup pintu kandang kalau lewat, hehe.',
        pose: 'laugh',
        expression: 'laughing',
        talkStyle: 'happy',
      },
      {
        label: 'Ada saran?',
        reply: 'Coba mampir ke lumbung atau jalan-jalan ke Sawah Terasering di sebelah utara.',
        pose: 'explain',
        expression: 'explaining',
        talkStyle: 'normal',
      },
      {
        label: 'Pamit',
        reply: 'Siap, selamat menikmati suasana peternakan!',
        pose: 'greet',
        expression: 'smile',
        talkStyle: 'happy',
        close: true,
      },
    ],
  },
  'Bu Ani': {
    greeting: 'Halo! Aku baru selesai mengecek ayam dan rumah. Ada yang bisa dibantu?',
    pose: 'greet',
    expression: 'happy',
    talkStyle: 'happy',
    choices: [
      {
        label: 'Sibuk apa hari ini?',
        reply: 'Dari pagi keliling memberi pakan ayam, merapikan rumah, lalu menyapa hewan-hewan.',
        pose: 'explain',
        expression: 'explaining',
        talkStyle: 'happy',
      },
      {
        label: 'Boleh main ke rumah?',
        reply: 'Boleh dong! Langsung saja masuk lewat pintu depan Rumah Petani, kucingku suka ditemani.',
        pose: 'laugh',
        expression: 'laughing',
        talkStyle: 'happy',
      },
      {
        label: 'Sampai nanti',
        reply: 'Dadah! Nanti mampir lagi ya.',
        pose: 'greet',
        expression: 'wink',
        talkStyle: 'happy',
        close: true,
      },
    ],
  },
  'Kang Asep': {
    greeting: 'Wilujeng sumping di Sawah Terasering! Air irigasinya mengalir lancar hari ini.',
    pose: 'greet',
    expression: 'happy',
    talkStyle: 'happy',
    choices: [
      {
        label: 'Kapan panen?',
        reply: 'Petak paling atas sudah mulai menguning. Sebentar lagi pasti rame panen raya!',
        pose: 'explain',
        expression: 'explaining',
        talkStyle: 'normal',
      },
      {
        label: 'Saungnya nyaman?',
        reply: 'Nyaman banget buat istirahat! Masuk saja kalau mau berteduh sebentar.',
        pose: 'laugh',
        expression: 'laughing',
        talkStyle: 'happy',
      },
      {
        label: 'Pamit',
        reply: 'Mangga, hati-hati di pematang sawah ya!',
        pose: 'greet',
        expression: 'smile',
        talkStyle: 'happy',
        close: true,
      },
    ],
  },
  'Mbak Sari': {
    greeting: 'Hai! Kebun sayur dan rumah kaca lagi segar-segarnya nih.',
    pose: 'greet',
    expression: 'happy',
    talkStyle: 'happy',
    choices: [
      {
        label: 'Tanam apa saja?',
        reply: 'Ada wortel, kubis, labu, jagung, sama pohon apel dan jeruk di tepi kebun.',
        pose: 'explain',
        expression: 'explaining',
        talkStyle: 'happy',
      },
      {
        label: 'Kelincinya jinak?',
        reply: 'Jinak banget! Coba dekati dan elus saja, mereka suka melompat senang.',
        pose: 'laugh',
        expression: 'laughing',
        talkStyle: 'happy',
      },
      {
        label: 'Pamit',
        reply: 'Oke, selamat jalan-jalan ya!',
        pose: 'greet',
        expression: 'wink',
        talkStyle: 'happy',
        close: true,
      },
    ],
  },
  'Pak Eko': {
    greeting: 'Halo! Madu hutan kebun tahun ini harum sekali.',
    pose: 'greet',
    expression: 'happy',
    talkStyle: 'happy',
    choices: [
      {
        label: 'Aman dekat lebah?',
        reply: 'Selama tidak diganggu, lebah-lebahnya tenang dan membantu penyerbukan kebun.',
        pose: 'explain',
        expression: 'explaining',
        talkStyle: 'normal',
      },
      {
        label: 'Isi gudang kebun?',
        reply: 'Alat berkebun, karung pupuk, dan catatan panen. Silakan masuk kalau penasaran!',
        pose: 'greet',
        expression: 'happy',
        talkStyle: 'happy',
      },
      {
        label: 'Pamit',
        reply: 'Terima kasih sudah mampir!',
        pose: 'greet',
        expression: 'smile',
        talkStyle: 'happy',
        close: true,
      },
    ],
  },
  'Pak Budi': {
    greeting: 'Selamat datang di Gudang & Penggilingan! Padi dari sawah baru saja masuk.',
    pose: 'greet',
    expression: 'working',
    talkStyle: 'normal',
    choices: [
      {
        label: 'Proses gilingnya?',
        reply: 'Gabah dijemur dulu sampai kering, lalu digiling jadi beras dan disimpan di silo.',
        pose: 'explain',
        expression: 'explaining',
        talkStyle: 'normal',
      },
      {
        label: 'Boleh lihat mesin?',
        reply: 'Silakan masuk ke Gudang Penggilingan. Hati-hati ada kucing penjaga di dekat karung!',
        pose: 'laugh',
        expression: 'laughing',
        talkStyle: 'happy',
      },
      {
        label: 'Pamit',
        reply: 'Siap, lanjutkan perjalananmu!',
        pose: 'greet',
        expression: 'smile',
        talkStyle: 'normal',
        close: true,
      },
    ],
  },
  'Bang Riko': {
    greeting: 'Yo! Truk distribusi sudah siap angkut hasil panen ke pasar.',
    pose: 'greet',
    expression: 'laughing',
    talkStyle: 'happy',
    choices: [
      {
        label: 'Kirim ke mana?',
        reply: 'Rutenya muter dari penggilingan, peternakan, kebun, sampai Pasar Tani!',
        pose: 'explain',
        expression: 'explaining',
        talkStyle: 'happy',
      },
      {
        label: 'Capek nyetir?',
        reply: 'Santai, pemandangannya hijau terus jadi betah di jalan.',
        pose: 'laugh',
        expression: 'laughing',
        talkStyle: 'happy',
      },
      {
        label: 'Gas terus!',
        reply: 'Mantap! Hati-hati di jalan juga ya!',
        pose: 'greet',
        expression: 'grin',
        talkStyle: 'happy',
        close: true,
      },
    ],
  },
  'Bu Rina': {
    greeting: 'Mari mampir ke Pasar Tani! Sayur, buah, dan beras segar tersedia hari ini.',
    pose: 'greet',
    expression: 'happy',
    talkStyle: 'happy',
    choices: [
      {
        label: 'Yang paling laris?',
        reply: 'Paling cepat habis itu buah kebun sama beras wangi dari penggilingan Pak Budi.',
        pose: 'explain',
        expression: 'explaining',
        talkStyle: 'happy',
      },
      {
        label: 'Suasana pasar?',
        reply: 'Rame tapi santai! Masuk saja ke Kios Utama kalau mau ngobrol lebih dekat.',
        pose: 'laugh',
        expression: 'laughing',
        talkStyle: 'happy',
      },
      {
        label: 'Pamit',
        reply: 'Terima kasih sudah singgah di kios!',
        pose: 'greet',
        expression: 'smile',
        talkStyle: 'happy',
        close: true,
      },
    ],
  },
  'Mas Dani': {
    greeting: 'Halo! Aku lagi belanja bahan segar buat dibawa pulang.',
    pose: 'greet',
    expression: 'happy',
    talkStyle: 'happy',
    choices: [
      {
        label: 'Beli apa saja?',
        reply: 'Labu, wortel, sama beberapa buah apel. Kelihatannya manis-manis!',
        pose: 'explain',
        expression: 'explaining',
        talkStyle: 'happy',
      },
      {
        label: 'Suka desa ini?',
        reply: 'Suka banget, warganya ramah dan semua lokasinya asyik dijelajahi.',
        pose: 'laugh',
        expression: 'laughing',
        talkStyle: 'happy',
      },
      {
        label: 'Pamit',
        reply: 'Oke, selamat jalan-jalan!',
        pose: 'greet',
        expression: 'smile',
        talkStyle: 'happy',
        close: true,
      },
    ],
  },
  'Bu Maya': {
    greeting: 'Halo! Aku lagi mengecek kincir air dan tekanan pompa irigasi.',
    pose: 'greet',
    expression: 'explaining',
    talkStyle: 'normal',
    choices: [
      {
        label: 'Pompa aman?',
        reply: 'Debit air normal dan kincir berputar stabil untuk mengairi semua sawah.',
        pose: 'explain',
        expression: 'explaining',
        talkStyle: 'normal',
      },
      {
        label: 'Boleh masuk rumah pompa?',
        reply: 'Boleh, panel kontrolnya rapi di dalam. Bebek di sungai juga ramai hari ini!',
        pose: 'laugh',
        expression: 'laughing',
        talkStyle: 'happy',
      },
      {
        label: 'Pamit',
        reply: 'Sampai ketemu lagi!',
        pose: 'greet',
        expression: 'smile',
        talkStyle: 'happy',
        close: true,
      },
    ],
  },
}

export const ANIMAL_PET_REACTIONS: Record<string, AnimalPetReaction> = {
  cow: { label: 'Sapi', message: 'Sapi mengibas ekor senang!', sound: 'Mooo~', emoji: '💛', hopVelocity: 0 },
  buffalo: { label: 'Kerbau', message: 'Kerbau menunduk tenang saat dielus.', sound: 'Muuuh~', emoji: '🤎', hopVelocity: 0 },
  sheep: { label: 'Domba', message: 'Domba melompat kecil dengan bulu lembut!', sound: 'Mbeek~', emoji: '🤍', hopVelocity: 1.5 },
  goat: { label: 'Kambing', message: 'Kambing mengangguk ceria!', sound: 'Mbeee!', emoji: '💚', hopVelocity: 1.7 },
  horse: { label: 'Kuda', message: 'Kuda meringkik pelan penuh semangat!', sound: 'Hiii~', emoji: '🧡', hopVelocity: 0.9 },
  dog: { label: 'Anjing', message: 'Anjing menggoyang ekor kegirangan!', sound: 'Guk guk!', emoji: '❤️', hopVelocity: 2.3 },
  cat: { label: 'Kucing', message: 'Kucing mendengkur manja di dekatmu!', sound: 'Meong~', emoji: '💖', hopVelocity: 1.4 },
  rabbit: { label: 'Kelinci', message: 'Kelinci melompat-lompat riang!', sound: 'Hop hop!', emoji: '💕', hopVelocity: 2.6 },
  chicken: { label: 'Ayam', message: 'Ayam berkotek senang sambil mengepak!', sound: 'Petok petok!', emoji: '💛', hopVelocity: 2.0 },
  rooster: { label: 'Ayam Jago', message: 'Ayam jago berkokok gagah!', sound: 'Kukuruyuk!', emoji: '🔥', hopVelocity: 2.1 },
  chick: { label: 'Anak Ayam', message: 'Anak ayam mencicit imut sekali!', sound: 'Ciap ciap!', emoji: '🐥', hopVelocity: 2.4 },
  duck: { label: 'Bebek', message: 'Bebek mengepak sayap sambil bersuara!', sound: 'Kwek kwek!', emoji: '💙', hopVelocity: 1.2 },
  goose: { label: 'Angsa', message: 'Angsa menoleh ramah ke arahmu!', sound: 'Hoonk!', emoji: '🤍', hopVelocity: 1.0 },
}

export function getNpcDialogueProfile(name: string): NpcDialogueProfile {
  return NPC_DIALOGUES_BY_NAME[name] ?? DEFAULT_NPC_DIALOGUE
}

export function getAnimalPetReaction(speciesKey: string): AnimalPetReaction {
  return ANIMAL_PET_REACTIONS[speciesKey] ?? {
    label: 'Hewan',
    message: 'Hewan tampak senang saat dielus!',
    sound: '✨',
    emoji: '❤️',
    hopVelocity: 1.5,
  }
}
