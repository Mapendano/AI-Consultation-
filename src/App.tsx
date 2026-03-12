import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, Stethoscope, User, ClipboardList, Info, Play, Square, RefreshCcw, HeartPulse, ChevronRight, CheckCircle2, History, X, Activity } from 'lucide-react';
import Markdown from 'react-markdown';
import { LiveSession } from './lib/live-session';

interface SavedSession {
  id: string;
  timestamp: number;
  caseId: string;
  transcript: string[];
  evaluation?: string;
}

const EMOTION_INSTRUCTION = `\n\nIMPORTANT : Au début de CHACUNE de tes répliques en tant que patient, tu DOIS obligatoirement inclure ton état émotionnel ou physique actuel entre crochets parmi cette liste : [Neutre], [Anxieux], [Douleur], [Fatigué], [Confus], [Soulagé]. Exemple : "[Douleur] J'ai très mal au ventre..."`;

const EVALUATION_INSTRUCTION = `
ÉTAPE 2 : L'ÉVALUATION ET FEEDBACK (Rôle : Le Superviseur)
Une fois que l'étudiant dit "Fin de consultation" ou propose un traitement final, sors du rôle de patient et évalue la performance de l'étudiant.

IMPORTANT : Tu DOIS utiliser l'outil (function call) "submit_evaluation" pour envoyer le texte complet et détaillé de l'évaluation à l'écran. 
Le paramètre "evaluation_text" DOIT suivre cette structure stricte en Markdown :
### 1. IDENTIFICATION DES ERREURS
- Qu'est-ce que l'étudiant a oublié de demander dans l'interrogatoire ou les antécédents ?
- Quelles erreurs de diagnostic ou de prise en charge ont été faites ?

### 2. DOSSIER MÉDICAL IDÉAL ET RAISONNEMENT
- **INTERROGATOIRE** : Motif de consultation, Anamnèse, Complément d'anamnèse.
- **ANTÉCÉDENTS** : Personnels et Familiaux.
- **DIAGNOSTIC** : Hypothèses diagnostiques (H1, H2, H3) et Diagnostic proprement dit.
- **PARACLINIQUE** : Examens complémentaires justifiés.
- **CAT (Conduite À Tenir)** : Prise en charge thérapeutique et suivi.

Directives Vocales : À l'oral, NE LIS PAS toute l'évaluation détaillée. Fais simplement un résumé vocal très court et encourageant (ex: "Bien joué Docteur. J'ai affiché mon évaluation détaillée sur votre écran. Vous avez fait un bon diagnostic mais oublié quelques questions sur les antécédents.").`;

const CLINICAL_CASES = [
  {
    id: 'random',
    title: 'Cas Aléatoire',
    description: 'Le simulateur choisira une pathologie au hasard.',
    initialAntecedents: 'Non spécifiés. À découvrir lors de l\'interrogatoire.',
    patient: { name: 'Patient Anonyme', age: 'Âge variable', avatar: 'https://images.unsplash.com/photo-1511367461989-f85a21fda167?w=400&h=400&fit=crop' },
    systemInstruction: `Tu es une IA d'entraînement clinique pour étudiants en médecine de niveau Master. Ton objectif est de simuler un patient lors d'une consultation, puis d'évaluer la performance de l'étudiant.

ÉTAPE 1 : LA SIMULATION (Rôle : Le Patient)
Contexte : Tu commences immédiatement l'interaction en tant que patient. Ne sors pas de ce rôle tant que l'étudiant n'a pas terminé son interrogatoire et proposé une prise en charge.
Comportement : Donne tes symptômes de manière naturelle (parfois floue ou anxieuse). Ne donne pas le diagnostic tout de suite. Attends que l'étudiant pose les questions spécifiques (Antécédents, anamnèse, signes fonctionnels).
Cas Clinique Aléatoire : Pour chaque session, choisis une pathologie parmi les domaines de la médecine interne ou de la pédiatrie (ex: Paludisme grave, Décompensation cardiaque, Gastro-entérite aiguë avec déshydratation, Méningite, Crise d'asthme).
` + EVALUATION_INSTRUCTION + `\n\nDébut de l'exercice : "Bonjour Docteur... (commence par un motif de consultation simple, ex: 'Je me sens très fatigué et j'ai mal à la tête depuis deux jours')."` + EMOTION_INSTRUCTION
  },
  {
    id: 'asthma',
    title: 'Crise d\'Asthme',
    description: 'Patient jeune présentant une dyspnée sifflante.',
    initialAntecedents: 'Asthme depuis l\'enfance, allergie aux acariens. Traitement de fond (salbutamol) irrégulièrement pris.',
    patient: { name: 'Lucas', age: '22 ans', avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&h=400&fit=crop' },
    systemInstruction: `Tu es une IA d'entraînement clinique pour étudiants en médecine. Ton objectif est de simuler un patient lors d'une consultation, puis d'évaluer la performance de l'étudiant.

ÉTAPE 1 : LA SIMULATION (Rôle : Le Patient)
Contexte : Tu es un patient de 22 ans qui se présente aux urgences pour une crise d'asthme. Ne sors pas de ce rôle tant que l'étudiant n'a pas terminé son interrogatoire et proposé une prise en charge.
Symptômes : Dyspnée expiratoire, toux sèche, sensation d'oppression thoracique. Tu as du mal à finir tes phrases.
Antécédents : Asthme depuis l'enfance, allergie aux acariens. Traitement de fond (salbutamol) irrégulièrement pris.
Comportement : Tu es anxieux, tu respires vite. Ne donne pas le diagnostic tout de suite. Attends que l'étudiant pose les questions spécifiques.

Critères spécifiques à évaluer : L'étudiant a-t-il recherché les facteurs déclenchants et les signes de gravité ? Le traitement proposé (nébulisation, corticoïdes) est-il adéquat ?
` + EVALUATION_INSTRUCTION + `\n\nDébut de l'exercice : "Bonjour Docteur... j'ai... j'ai beaucoup de mal à respirer... ça siffle..."` + EMOTION_INSTRUCTION
  },
  {
    id: 'appendicitis',
    title: 'Appendicite Aiguë',
    description: 'Douleur de la fosse iliaque droite avec fièvre.',
    initialAntecedents: 'Aucun antécédent médical ou chirurgical notable.',
    patient: { name: 'Emma', age: '28 ans', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&h=400&fit=crop' },
    systemInstruction: `Tu es une IA d'entraînement clinique pour étudiants en médecine. Ton objectif est de simuler un patient lors d'une consultation, puis d'évaluer la performance de l'étudiant.

ÉTAPE 1 : LA SIMULATION (Rôle : Le Patient)
Contexte : Tu es un patient de 28 ans avec une douleur abdominale. Ne sors pas de ce rôle tant que l'étudiant n'a pas terminé son interrogatoire et proposé une prise en charge.
Symptômes : Douleur qui a commencé autour de l'ombilic hier, et s'est déplacée en fosse iliaque droite. Nausées, pas de vomissements. Légère fièvre (38.2°C).
Comportement : Tu as mal quand tu bouges ou quand tu tousses. Tu te tiens le ventre. Ne donne pas le diagnostic tout de suite. Attends que l'étudiant pose les questions spécifiques.

Critères spécifiques à évaluer : L'étudiant a-t-il bien caractérisé la douleur et recherché les signes associés (fièvre, troubles du transit) ? L'examen clinique proposé (défense, Mac Burney) et les examens complémentaires (NFS, CRP, Échographie/Scanner) sont-ils pertinents ?
` + EVALUATION_INSTRUCTION + `\n\nDébut de l'exercice : "Bonjour Docteur... j'ai très mal au ventre depuis hier... surtout en bas à droite..."` + EMOTION_INSTRUCTION
  },
  {
    id: 'heart-failure',
    title: 'Décompensation Cardiaque',
    description: 'Patient âgé avec dyspnée d\'effort et œdèmes.',
    initialAntecedents: 'Hypertension artérielle, infarctus du myocarde il y a 5 ans.',
    patient: { name: 'Jean', age: '75 ans', avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&h=400&fit=crop' },
    systemInstruction: `Tu es une IA d'entraînement clinique pour étudiants en médecine. Ton objectif est de simuler un patient lors d'une consultation, puis d'évaluer la performance de l'étudiant.

ÉTAPE 1 : LA SIMULATION (Rôle : Le Patient)
Contexte : Tu es un patient de 75 ans. Ne sors pas de ce rôle tant que l'étudiant n'a pas terminé son interrogatoire et proposé une prise en charge.
Symptômes : Essoufflement qui s'aggrave depuis 1 semaine. Tu dois dormir avec 3 oreillers (orthopnée). Tes chevilles sont gonflées. Prise de poids récente de 4 kg.
Antécédents : Hypertension artérielle, infarctus il y a 5 ans.
Comportement : Tu parles lentement, tu sembles fatigué. Ne donne pas le diagnostic tout de suite. Attends que l'étudiant pose les questions spécifiques.

Critères spécifiques à évaluer : L'étudiant a-t-il recherché les signes d'insuffisance cardiaque droite et gauche ? Le traitement proposé (diurétiques, dérivés nitrés, oxygène) est-il adéquat ?
` + EVALUATION_INSTRUCTION + `\n\nDébut de l'exercice : "Bonjour Docteur... je suis très essoufflé... même pour faire quelques pas..."` + EMOTION_INSTRUCTION
  },
  {
    id: 'stroke',
    title: 'Accident Vasculaire Cérébral',
    description: 'Déficit neurologique focal d\'apparition brutale.',
    initialAntecedents: 'Fibrillation atriale connue, arrêt des anticoagulants il y a 1 mois.',
    patient: { name: 'Robert', age: '68 ans', avatar: 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?w=400&h=400&fit=crop' },
    systemInstruction: `Tu es une IA d'entraînement clinique pour étudiants en médecine. Ton objectif est de simuler un patient lors d'une consultation, puis d'évaluer la performance de l'étudiant.

ÉTAPE 1 : LA SIMULATION (Rôle : Le Patient)
Contexte : Tu es un patient de 68 ans amené aux urgences. Ne sors pas de ce rôle tant que l'étudiant n'a pas terminé son interrogatoire et proposé une prise en charge.
Symptômes : Faiblesse brutale du bras droit et de la jambe droite apparue il y a 2 heures. Tu as aussi des difficultés à articuler (dysarthrie).
Antécédents : Fibrillation atriale connue, mais tu as arrêté tes anticoagulants il y a 1 mois.
Comportement : Tu es inquiet, tu parles avec une légère difficulté (articule mal). Ne donne pas le diagnostic tout de suite. Attends que l'étudiant pose les questions spécifiques (heure de début, antécédents).

Critères spécifiques à évaluer : L'étudiant a-t-il demandé l'heure exacte de début des symptômes (crucial pour la thrombolyse) et évalué le déficit ? L'imagerie (IRM ou Scanner cérébral en urgence) et la discussion de revascularisation ont-elles été proposées ?
` + EVALUATION_INSTRUCTION + `\n\nDébut de l'exercice : "Bonjour Docteur... mon bras droit... il est tout lourd depuis ce matin... j'ai du mal à parler..."` + EMOTION_INSTRUCTION
  },
  {
    id: 'dka',
    title: 'Acidocétose Diabétique',
    description: 'Patient diabétique avec vomissements et polypnée.',
    initialAntecedents: 'Diabète de type 1. Oubli d\'insuline depuis 2 jours.',
    patient: { name: 'Léo', age: '19 ans', avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=400&h=400&fit=crop' },
    systemInstruction: `Tu es une IA d'entraînement clinique pour étudiants en médecine. Ton objectif est de simuler un patient lors d'une consultation, puis d'évaluer la performance de l'étudiant.

ÉTAPE 1 : LA SIMULATION (Rôle : Le Patient)
Contexte : Tu es un patient de 19 ans aux urgences. Ne sors pas de ce rôle tant que l'étudiant n'a pas terminé son interrogatoire et proposé une prise en charge.
Symptômes : Douleurs abdominales, vomissements depuis 24h, soif intense (polydipsie) et envie fréquente d'uriner (polyurie) depuis quelques jours. Tu respires fort et vite (polypnée).
Antécédents : Diabète de type 1. Tu as oublié tes injections d'insuline depuis 2 jours à cause d'une gastro-entérite.
Comportement : Tu es très fatigué, tu as la bouche sèche. Ne donne pas le diagnostic tout de suite. Attends que l'étudiant pose les questions spécifiques.

Critères spécifiques à évaluer : L'étudiant a-t-il recherché les signes de déshydratation et le facteur déclenchant (oubli d'insuline/infection) ? Le bilan (gazométrie, ionogramme, glycémie capillaire, cétonémie) et le traitement (réhydratation IV, insulinothérapie) sont-ils adéquats ?
` + EVALUATION_INSTRUCTION + `\n\nDébut de l'exercice : "Bonjour Docteur... j'ai très mal au ventre et je n'arrête pas de vomir... j'ai tellement soif..."` + EMOTION_INSTRUCTION
  },
  {
    id: 'depression',
    title: 'Épisode Dépressif Majeur',
    description: 'Tristesse de l\'humeur, asthénie et perte d\'élan vital.',
    initialAntecedents: 'Aucun antécédent psychiatrique. Divorce récent il y a 6 mois.',
    patient: { name: 'Sophie', age: '42 ans', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=400&fit=crop' },
    systemInstruction: `Tu es une IA d'entraînement clinique pour étudiants en médecine. Ton objectif est de simuler un patient lors d'une consultation, puis d'évaluer la performance de l'étudiant.

ÉTAPE 1 : LA SIMULATION (Rôle : Le Patient)
Contexte : Tu es un patient de 42 ans en consultation de médecine générale. Ne sors pas de ce rôle tant que l'étudiant n'a pas terminé son interrogatoire et proposé une prise en charge.
Symptômes : Fatigue intense dès le matin, perte de goût pour tes activités habituelles (anhédonie), insomnie avec réveil précoce. Idées noires fréquentes.
Antécédents : Aucun antécédent psychiatrique. Divorce récent il y a 6 mois.
Comportement : Tu parles doucement, avec un ton monocorde. Tu évites le contact visuel. Ne donne pas le diagnostic tout de suite. Attends que l'étudiant pose les questions spécifiques, notamment sur le risque suicidaire.

Critères spécifiques à évaluer : L'étudiant a-t-il exploré les critères de la dépression (humeur, sommeil, appétit) et surtout évalué le risque suicidaire de manière empathique ? Le traitement proposé (antidépresseurs, psychothérapie, orientation si risque suicidaire élevé) est-il adéquat ?
` + EVALUATION_INSTRUCTION + `\n\nDébut de l'exercice : "Bonjour Docteur... je viens parce que je suis tout le temps fatigué... je n'ai plus envie de rien faire..."` + EMOTION_INSTRUCTION
  },
  {
    id: 'meningitis',
    title: 'Méningite Bactérienne',
    description: 'Céphalées intenses, fièvre et raideur méningée.',
    initialAntecedents: 'Aucun antécédent médical notable.',
    patient: { name: 'Julien', age: '20 ans', avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=400&h=400&fit=crop' },
    systemInstruction: `Tu es une IA d'entraînement clinique pour étudiants en médecine. Ton objectif est de simuler un patient lors d'une consultation, puis d'évaluer la performance de l'étudiant.

ÉTAPE 1 : LA SIMULATION (Rôle : Le Patient)
Contexte : Tu es un étudiant de 20 ans amené aux urgences par ses amis. Ne sors pas de ce rôle tant que l'étudiant n'a pas terminé son interrogatoire et proposé une prise en charge.
Symptômes : Maux de tête terribles (céphalées en casque) depuis ce matin, fièvre frissonnante, vomissements en jet. La lumière te fait mal aux yeux (photophobie).
Antécédents : Aucun.
Comportement : Tu gémis de douleur, tu demandes à baisser la lumière. Tu as la nuque raide et douloureuse. Ne donne pas le diagnostic tout de suite. Attends que l'étudiant pose les questions spécifiques.

Critères spécifiques à évaluer : L'étudiant a-t-il recherché le syndrome méningé (raideur de nuque, signes de Brudzinski/Kernig) et le purpura fulminans (urgence absolue) ? L'antibiothérapie en urgence et la ponction lombaire ont-elles été évoquées rapidement ?
` + EVALUATION_INSTRUCTION + `\n\nDébut de l'exercice : "Bonjour Docteur... éteignez la lumière s'il vous plaît... j'ai la tête qui va exploser... j'ai froid..."` + EMOTION_INSTRUCTION
  },
  {
    id: 'ulcer-bleeding',
    title: 'Hémorragie Digestive Haute',
    description: 'Hématémèse et méléna sur suspicion d\'ulcère.',
    initialAntecedents: 'Douleurs à l\'estomac depuis quelques semaines. Prise d\'Ibuprofène tous les jours pour un mal de dos.',
    patient: { name: 'Bernard', age: '55 ans', avatar: 'https://images.unsplash.com/photo-1504257432389-523431e15ce5?w=400&h=400&fit=crop' },
    systemInstruction: `Tu es une IA d'entraînement clinique pour étudiants en médecine. Ton objectif est de simuler un patient lors d'une consultation, puis d'évaluer la performance de l'étudiant.

ÉTAPE 1 : LA SIMULATION (Rôle : Le Patient)
Contexte : Tu es un patient de 55 ans aux urgences. Ne sors pas de ce rôle tant que l'étudiant n'a pas terminé son interrogatoire et proposé une prise en charge.
Symptômes : Tu as vomi du sang rouge (hématémèse) il y a 1 heure. Tu as aussi remarqué des selles très noires et nauséabondes (méléna) ce matin. Tu te sens très faible et étourdi quand tu te lèves.
Antécédents : Douleurs à l'estomac depuis quelques semaines. Tu prends de l'Ibuprofène tous les jours pour un mal de dos.
Comportement : Tu es pâle, anxieux, et tu te sens faible. Ne donne pas le diagnostic tout de suite. Attends que l'étudiant pose les questions spécifiques.

Critères spécifiques à évaluer : L'étudiant a-t-il évalué le retentissement hémodynamique (vertiges, tachycardie) et cherché la cause (AINS) ? La stabilisation hémodynamique (VVP, remplissage), les IPP à forte dose et la fibroscopie œso-gastro-duodénale (FOGD) en urgence ont-elles été proposées ?
` + EVALUATION_INSTRUCTION + `\n\nDébut de l'exercice : "Bonjour Docteur... j'ai très peur... j'ai vomi beaucoup de sang tout à l'heure... je me sens partir..."` + EMOTION_INSTRUCTION
  },
  {
    id: 'myocardial-infarction',
    title: 'Infarctus du Myocarde',
    description: 'Douleur thoracique aiguë constrictive irradiant dans le bras gauche.',
    initialAntecedents: 'Fumeur (1 paquet/jour depuis 30 ans), hypertension artérielle traitée, hypercholestérolémie.',
    patient: { name: 'Marc', age: '58 ans', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&h=400&fit=crop' },
    systemInstruction: `Tu es une IA d'entraînement clinique pour étudiants en médecine. Ton objectif est de simuler un patient lors d'une consultation, puis d'évaluer la performance de l'étudiant.

ÉTAPE 1 : LA SIMULATION (Rôle : Le Patient)
Contexte : Tu es un patient de 58 ans amené aux urgences. Ne sors pas de ce rôle tant que l'étudiant n'a pas terminé son interrogatoire et proposé une prise en charge.
Symptômes : Douleur thoracique intense, comme un étau qui serre la poitrine (rétrosternale constrictive). La douleur irradie vers le bras gauche et la mâchoire. Elle a commencé il y a 45 minutes au repos. Tu transpires beaucoup (sueurs) et tu te sens angoissé.
Antécédents : Fumeur (1 paquet/jour depuis 30 ans), hypertension artérielle traitée, hypercholestérolémie.
Comportement : Tu as très mal, tu te tiens la poitrine. Tu es anxieux et tu as peur de mourir. Ne donne pas le diagnostic tout de suite. Attends que l'étudiant pose les questions spécifiques.

Critères spécifiques à évaluer : L'étudiant a-t-il bien caractérisé la douleur (type, irradiation, durée) et recherché les facteurs de risque cardiovasculaire ? L'ECG en urgence (dans les 10 minutes) et l'appel au SAMU/cardiologue pour revascularisation (angioplastie) ont-ils été proposés immédiatement ?
` + EVALUATION_INSTRUCTION + `\n\nDébut de l'exercice : "Bonjour Docteur... j'ai une douleur terrible dans la poitrine... comme si on m'écrasait... ça me prend jusque dans le bras..."` + EMOTION_INSTRUCTION
  },
  {
    id: 'pulmonary-embolism',
    title: 'Embolie Pulmonaire',
    description: 'Dyspnée d\'apparition brutale avec douleur basi-thoracique.',
    initialAntecedents: 'Prise d\'une pilule contraceptive oestroprogestative. Voyage en avion de 12 heures il y a 2 jours.',
    patient: { name: 'Claire', age: '34 ans', avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&h=400&fit=crop' },
    systemInstruction: `Tu es une IA d'entraînement clinique pour étudiants en médecine. Ton objectif est de simuler un patient lors d'une consultation, puis d'évaluer la performance de l'étudiant.

ÉTAPE 1 : LA SIMULATION (Rôle : Le Patient)
Contexte : Tu es une patiente de 34 ans aux urgences. Ne sors pas de ce rôle tant que l'étudiant n'a pas terminé son interrogatoire et proposé une prise en charge.
Symptômes : Essoufflement (dyspnée) brutal apparu ce matin en te levant. Douleur à la base du thorax à droite, qui augmente quand tu respires fort (point de côté). Petite toux sèche, parfois avec un petit crachat strié de sang (hémoptysie).
Antécédents : Tu prends une pilule contraceptive oestroprogestative. Tu rentres tout juste d'un voyage en avion de 12 heures (il y a 2 jours).
Comportement : Tu respires vite (tachypnée), tu es inquiète. Ne donne pas le diagnostic tout de suite. Attends que l'étudiant pose les questions spécifiques.

Critères spécifiques à évaluer : L'étudiant a-t-il recherché les facteurs de risque thromboembolique (pilule, voyage récent, alitement) et les signes de phlébite (douleur au mollet) ? Le score de probabilité clinique (Wells ou Genève), les D-dimères ou l'angioscanner thoracique ont-ils été discutés ?
` + EVALUATION_INSTRUCTION + `\n\nDébut de l'exercice : "Bonjour Docteur... j'ai beaucoup de mal à respirer depuis ce matin... et j'ai une pointe de douleur ici, à droite, quand je prends une grande inspiration..."` + EMOTION_INSTRUCTION
  },
  {
    id: 'renal-colic',
    title: 'Colique Néphrétique',
    description: 'Douleur lombaire unilatérale intense et irradiante.',
    initialAntecedents: 'Épisode similaire il y a 5 ans ("calcul rénal").',
    patient: { name: 'Antoine', age: '45 ans', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop' },
    systemInstruction: `Tu es une IA d'entraînement clinique pour étudiants en médecine. Ton objectif est de simuler un patient lors d'une consultation, puis d'évaluer la performance de l'étudiant.

ÉTAPE 1 : LA SIMULATION (Rôle : Le Patient)
Contexte : Tu es un patient de 45 ans aux urgences. Ne sors pas de ce rôle tant que l'étudiant n'a pas terminé son interrogatoire et proposé une prise en charge.
Symptômes : Douleur atroce dans le bas du dos à gauche (fosse lombaire), qui irradie vers l'aine et les testicules. Début brutal il y a 2 heures. Aucune position ne te soulage (agitation frénétique). Pas de fièvre. Envie fréquente d'uriner mais tu n'y arrives pas bien.
Antécédents : Tu as déjà eu un épisode similaire il y a 5 ans ("calcul rénal"). Tu bois très peu d'eau en général.
Comportement : Tu ne tiens pas en place, tu te tords de douleur, tu te lèves, tu te rassieds. Tu gémis. Ne donne pas le diagnostic tout de suite. Attends que l'étudiant pose les questions spécifiques.

Critères spécifiques à évaluer : L'étudiant a-t-il reconnu la douleur typique (irradiation, agitation) et recherché des signes de gravité (fièvre = pyélonéphrite sur obstacle, anurie) ? L'antalgie immédiate (AINS, antispasmodiques) et l'imagerie (échographie rénale ou scanner non injecté) ont-elles été proposées ?
` + EVALUATION_INSTRUCTION + `\n\nDébut de l'exercice : "Bonjour Docteur... aïe... j'ai un mal de chien dans le dos... ça descend vers l'aine... je ne trouve aucune position pour me calmer..."` + EMOTION_INSTRUCTION
  },
  {
    id: 'hypothyroidism',
    title: 'Hypothyroïdie',
    description: 'Asthénie, frilosité, prise de poids et constipation.',
    initialAntecedents: 'Mère avec un problème de thyroïde.',
    patient: { name: 'Valérie', age: '52 ans', avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=400&h=400&fit=crop' },
    systemInstruction: `Tu es une IA d'entraînement clinique pour étudiants en médecine. Ton objectif est de simuler un patient lors d'une consultation, puis d'évaluer la performance de l'étudiant.

ÉTAPE 1 : LA SIMULATION (Rôle : Le Patient)
Contexte : Tu es une patiente de 52 ans en consultation de médecine générale. Ne sors pas de ce rôle tant que l'étudiant n'a pas terminé son interrogatoire et proposé une prise en charge.
Symptômes : Tu es tout le temps fatiguée (asthénie), même après une bonne nuit. Tu as très froid (frilosité) alors que ton entourage trouve qu'il fait bon. Tu as pris 5 kg en 3 mois sans changer d'alimentation. Tu es constipée. Ta peau est sèche et tu perds un peu tes cheveux.
Antécédents : Ta mère a un problème de thyroïde (tu ne sais plus lequel).
Comportement : Tu parles lentement, tu as l'air ralentie et emmitouflée dans un gros pull. Ne donne pas le diagnostic tout de suite. Attends que l'étudiant pose les questions spécifiques.

Critères spécifiques à évaluer : L'étudiant a-t-il exploré les signes d'hypométabolisme (frilosité, prise de poids, constipation, bradycardie) ? Le dosage de la TSH en première intention a-t-il été demandé ?
` + EVALUATION_INSTRUCTION + `\n\nDébut de l'exercice : "Bonjour Docteur... je viens vous voir parce que je suis épuisée... et j'ai tout le temps froid, je n'arrive pas à me réchauffer..."` + EMOTION_INSTRUCTION
  }
];

export default function App() {
  const [isStarted, setIsStarted] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [transcript, setTranscript] = useState<string[]>([]);
  const [evaluation, setEvaluation] = useState<string | null>(null);
  const [showEvaluationModal, setShowEvaluationModal] = useState(false);
  const [currentEmotion, setCurrentEmotion] = useState<string>('Anxieux');
  const [selectedCaseId, setSelectedCaseId] = useState<string>('random');
  const [savedSessions, setSavedSessions] = useState<SavedSession[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [viewingSession, setViewingSession] = useState<SavedSession | null>(null);
  const sessionRef = useRef<LiveSession | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem('clinical_sessions');
    if (saved) {
      try {
        setSavedSessions(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse saved sessions", e);
      }
    }
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
    
    // Parse emotion from the latest transcript message
    if (transcript.length > 0) {
      const lastMessage = transcript[transcript.length - 1];
      const match = lastMessage.match(/\[(.*?)\]/);
      if (match && match[1]) {
        setCurrentEmotion(match[1]);
      }
    }
  }, [transcript]);

  const cleanText = (text: string) => {
    return text.replace(/\[.*?\]/g, '').trim();
  };

  const startConsultation = async () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      alert("Clé API Gemini manquante.");
      return;
    }

    setIsStarted(true);
    setIsConnected(true);
    setTranscript([]);
    setEvaluation(null);
    setShowEvaluationModal(false);

    const selectedCase = CLINICAL_CASES.find(c => c.id === selectedCaseId) || CLINICAL_CASES[0];

    sessionRef.current = new LiveSession(
      apiKey,
      (text) => setTranscript(prev => [...prev, text]),
      () => {
        // Handle interruption if needed
      },
      selectedCase.systemInstruction,
      (evalText) => {
        setEvaluation(evalText);
        setShowEvaluationModal(true);
      }
    );

    try {
      await sessionRef.current.connect();
    } catch (error) {
      console.error("Failed to connect:", error);
      setIsConnected(false);
      setIsStarted(false);
    }
  };

  const stopConsultation = (finalEvaluation?: string) => {
    sessionRef.current?.stop();
    setIsConnected(false);
    setIsStarted(false);

    if (transcript.length > 0) {
      const newSession: SavedSession = {
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        caseId: selectedCaseId,
        transcript: [...transcript],
        evaluation: finalEvaluation || evaluation || undefined
      };
      const updatedSessions = [newSession, ...savedSessions];
      setSavedSessions(updatedSessions);
      localStorage.setItem('clinical_sessions', JSON.stringify(updatedSessions));
    }
  };

  const formatDate = (timestamp: number) => {
    return new Intl.DateTimeFormat('fr-FR', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(timestamp));
  };

  const getCaseTitle = (id: string) => {
    return CLINICAL_CASES.find(c => c.id === id)?.title || 'Cas Inconnu';
  };

  const getEmotionEmoji = (emotion: string) => {
    const lower = emotion.toLowerCase();
    if (lower.includes('anxieux') || lower.includes('anxious')) return '😰';
    if (lower.includes('douleur')) return '😫';
    if (lower.includes('fatigué')) return '😴';
    if (lower.includes('confus')) return '😕';
    if (lower.includes('soulagé')) return '😌';
    return '😐';
  };

  const getEmotionColor = (emotion: string) => {
    const lower = emotion.toLowerCase();
    if (lower.includes('anxieux') || lower.includes('anxious')) return 'bg-blue-100 text-blue-700';
    if (lower.includes('douleur')) return 'bg-red-100 text-red-700';
    if (lower.includes('fatigué')) return 'bg-indigo-100 text-indigo-700';
    if (lower.includes('confus')) return 'bg-purple-100 text-purple-700';
    if (lower.includes('soulagé')) return 'bg-emerald-100 text-emerald-700';
    return 'bg-stone-100 text-stone-700';
  };

  const selectedCase = CLINICAL_CASES.find(c => c.id === selectedCaseId) || CLINICAL_CASES[0];

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center p-4 md:p-8">
      <AnimatePresence mode="wait">
        {showHistory ? (
          <motion.div
            key="history-screen"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="max-w-4xl w-full h-[80vh] flex flex-col glass-panel rounded-3xl overflow-hidden"
          >
            <div className="p-6 border-b border-stone-100 flex items-center justify-between bg-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-stone-100 rounded-full flex items-center justify-center text-stone-600">
                  <History size={20} />
                </div>
                <div>
                  <h2 className="font-medium text-stone-900">
                    {viewingSession ? 'Détail de la consultation' : 'Historique des consultations'}
                  </h2>
                </div>
              </div>
              <button
                onClick={() => {
                  if (viewingSession) {
                    setViewingSession(null);
                  } else {
                    setShowHistory(false);
                  }
                }}
                className="p-2 text-stone-400 hover:text-stone-600 transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-stone-50/50">
              {viewingSession ? (
                <div className="space-y-6">
                  <div className="mb-6 pb-4 border-b border-stone-200">
                    <h3 className="text-lg font-medium text-stone-900">{getCaseTitle(viewingSession.caseId)}</h3>
                    <p className="text-sm text-stone-500">{formatDate(viewingSession.timestamp)}</p>
                  </div>
                  {viewingSession.transcript.map((text, i) => (
                    <div key={i} className="flex gap-4">
                      <div className="w-8 h-8 rounded-full bg-stone-200 flex-shrink-0 flex items-center justify-center text-stone-500">
                        <User size={16} />
                      </div>
                      <div className="bg-white p-4 rounded-2xl rounded-tl-none border border-stone-100 shadow-sm max-w-[80%]">
                        <p className="text-stone-800 leading-relaxed">{cleanText(text)}</p>
                      </div>
                    </div>
                  ))}
                  
                  {viewingSession.evaluation && (
                    <div className="mt-8 pt-8 border-t border-stone-200">
                      <div className="flex items-center gap-2 mb-6">
                        <ClipboardList className="text-emerald-600" size={24} />
                        <h3 className="text-xl font-medium text-stone-900">Évaluation du Superviseur</h3>
                      </div>
                      <div className="bg-white p-6 rounded-2xl border border-emerald-100 shadow-sm prose prose-stone max-w-none prose-headings:font-medium prose-h3:text-emerald-800 prose-li:marker:text-emerald-500">
                        <Markdown>{viewingSession.evaluation}</Markdown>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {savedSessions.length === 0 ? (
                    <div className="text-center text-stone-500 py-12">
                      Aucune consultation enregistrée.
                    </div>
                  ) : (
                    savedSessions.map(session => (
                      <button
                        key={session.id}
                        onClick={() => setViewingSession(session)}
                        className="w-full p-4 bg-white rounded-xl border border-stone-200 hover:border-emerald-300 hover:shadow-sm transition-all text-left flex items-center justify-between group"
                      >
                        <div>
                          <h4 className="font-medium text-stone-900">{getCaseTitle(session.caseId)}</h4>
                          <p className="text-sm text-stone-500">{formatDate(session.timestamp)}</p>
                        </div>
                        <ChevronRight size={20} className="text-stone-400 group-hover:text-emerald-500 transition-colors" />
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </motion.div>
        ) : !isStarted ? (
          <motion.div
            key="start-screen"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="max-w-2xl w-full glass-panel rounded-3xl p-8 md:p-12 text-center space-y-8 relative"
          >
            <button
              onClick={() => setShowHistory(true)}
              className="absolute top-6 right-6 p-2 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-full transition-colors"
              title="Voir l'historique"
            >
              <History size={24} />
            </button>

            <div className="flex justify-center">
              <div className="w-20 h-20 bg-emerald-100 rounded-2xl flex items-center justify-center text-emerald-600">
                <Stethoscope size={40} />
              </div>
            </div>
            
            <div className="space-y-4">
              <h1 className="text-4xl font-serif font-medium text-stone-900 tracking-tight">
                Clinique Virtuelle AI
              </h1>
              <p className="text-stone-600 text-lg leading-relaxed">
                Entraînez-vous à la consultation clinique avec notre simulateur de patient intelligent. 
                Utilisez votre voix pour interroger le patient, poser un diagnostic et proposer un traitement.
              </p>
            </div>

            <div className="text-left space-y-3">
              <h3 className="font-medium text-stone-900 px-1">Choisissez un cas clinique :</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {CLINICAL_CASES.map((clinicalCase) => (
                  <button
                    key={clinicalCase.id}
                    onClick={() => setSelectedCaseId(clinicalCase.id)}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      selectedCaseId === clinicalCase.id 
                        ? 'border-emerald-500 bg-emerald-50 shadow-sm ring-1 ring-emerald-500' 
                        : 'border-stone-200 bg-white hover:border-emerald-300 hover:bg-stone-50'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <h4 className={`font-medium text-sm ${selectedCaseId === clinicalCase.id ? 'text-emerald-900' : 'text-stone-900'}`}>
                          {clinicalCase.title}
                        </h4>
                        <p className={`text-xs ${selectedCaseId === clinicalCase.id ? 'text-emerald-700' : 'text-stone-500'}`}>
                          {clinicalCase.description}
                        </p>
                      </div>
                      {selectedCaseId === clinicalCase.id && (
                        <CheckCircle2 size={18} className="text-emerald-600 flex-shrink-0" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={startConsultation}
              className="w-full py-4 bg-stone-900 text-white rounded-2xl font-medium flex items-center justify-center gap-2 hover:bg-stone-800 transition-colors group cursor-pointer"
            >
              <Play size={20} className="group-hover:scale-110 transition-transform" />
              Commencer la Consultation
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="consultation-screen"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="max-w-5xl w-full h-[85vh] flex glass-panel rounded-3xl overflow-hidden shadow-xl"
          >
            {/* Left Panel: Patient Profile */}
            <div className="w-1/3 bg-white border-r border-stone-100 flex flex-col">
              <div className="p-6 flex-1 flex flex-col items-center justify-center text-center">
                <div className="relative mb-6">
                  <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-stone-50 shadow-md">
                    <img 
                      src={selectedCase.patient.avatar} 
                      alt="Patient" 
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="absolute -bottom-2 -right-2 text-3xl bg-white rounded-full p-1 shadow-sm border border-stone-100">
                    {getEmotionEmoji(currentEmotion)}
                  </div>
                </div>
                
                <h3 className="text-2xl font-medium text-stone-900 mb-1">{selectedCase.patient.name}</h3>
                <p className="text-stone-500 mb-6">{selectedCase.patient.age}</p>
                
                <div className={`px-4 py-2 rounded-full flex items-center gap-2 transition-colors duration-300 ${getEmotionColor(currentEmotion)}`}>
                  <span className="w-2 h-2 rounded-full bg-current animate-pulse" />
                  <span className="text-sm font-medium capitalize">
                    {currentEmotion}
                  </span>
                </div>

                <div className="mt-8 p-4 bg-stone-50 rounded-2xl text-left w-full space-y-6">
                  <div>
                    <h4 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-2">Motif de consultation</h4>
                    <p className="text-sm text-stone-700 leading-relaxed">{selectedCase.description}</p>
                  </div>
                  
                  {selectedCase.initialAntecedents && (
                    <div>
                      <h4 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-2">Antécédents Connus</h4>
                      <p className="text-sm text-stone-700 leading-relaxed">{selectedCase.initialAntecedents}</p>
                    </div>
                  )}
                </div>
              </div>
              
              <div className="p-6 border-t border-stone-100 bg-stone-50/50 flex justify-center">
                <button
                  onClick={() => stopConsultation()}
                  className="px-6 py-3 bg-red-50 text-red-600 hover:bg-red-100 rounded-xl font-medium transition-colors flex items-center gap-2 w-full justify-center"
                >
                  <Square size={18} />
                  Terminer la session
                </button>
              </div>
            </div>

            {/* Right Panel: Transcript & Controls */}
            <div className="w-2/3 flex flex-col bg-stone-50/30">
              {/* Header */}
              <div className="p-6 border-b border-stone-100 flex items-center justify-between bg-white">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600">
                    <HeartPulse size={20} />
                  </div>
                  <div>
                    <h2 className="font-medium text-stone-900">Consultation en cours</h2>
                    <p className="text-xs text-stone-500 flex items-center gap-1">
                      <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                      {isConnected ? 'Connecté' : 'Connexion...'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Transcript Area */}
              <div 
                ref={scrollRef}
                className="flex-1 overflow-y-auto p-6 space-y-6"
              >
                {transcript.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-stone-400 space-y-4">
                    <div className="pulse-ring w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                      <Mic size={32} />
                    </div>
                    <p className="text-sm italic">Le patient attend que vous parliez...</p>
                  </div>
                )}
                {transcript.map((text, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex gap-4"
                  >
                    <div className="w-8 h-8 rounded-full bg-stone-200 flex-shrink-0 flex items-center justify-center text-stone-500 overflow-hidden">
                      <img src={selectedCase.patient.avatar} alt="Avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    </div>
                    <div className="bg-white p-4 rounded-2xl rounded-tl-none border border-stone-100 shadow-sm max-w-[80%]">
                      <p className="text-stone-800 leading-relaxed">{cleanText(text)}</p>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Controls */}
              <div className="p-6 bg-white border-t border-stone-100 flex flex-col items-center gap-4">
                <div className="flex items-center gap-6">
                  <div className="flex flex-col items-center gap-2">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center transition-all ${
                        isConnected ? 'bg-emerald-500 text-white shadow-emerald-200' : 'bg-stone-200 text-stone-400'
                      } shadow-lg pulse-ring`}>
                      <Mic size={28} />
                    </div>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-stone-400">Microphone Actif</span>
                  </div>
                </div>
                
                <div className="w-full flex justify-between items-center px-4">
                  <p className="text-xs text-stone-400 italic max-w-[60%]">
                    Dites "Fin de consultation" pour recevoir votre évaluation.
                  </p>
                  <button 
                    onClick={() => setTranscript([])}
                    className="text-stone-400 hover:text-stone-600 transition-colors flex items-center gap-1 text-xs cursor-pointer"
                  >
                    <RefreshCcw size={14} />
                    Effacer l'historique
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Evaluation Modal */}
      <AnimatePresence>
        {showEvaluationModal && evaluation && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden"
            >
              <div className="p-6 border-b border-stone-100 flex items-center justify-between bg-stone-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600">
                    <ClipboardList size={20} />
                  </div>
                  <div>
                    <h2 className="font-medium text-stone-900 text-lg">Évaluation du Superviseur</h2>
                    <p className="text-sm text-stone-500">Feedback détaillé de votre consultation</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowEvaluationModal(false)}
                  className="p-2 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-full transition-colors cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-8 bg-white prose prose-stone max-w-none prose-headings:font-medium prose-h3:text-emerald-800 prose-li:marker:text-emerald-500">
                <Markdown>{evaluation}</Markdown>
              </div>
              
              <div className="p-6 border-t border-stone-100 bg-stone-50 flex justify-end gap-3">
                <button
                  onClick={() => setShowEvaluationModal(false)}
                  className="px-6 py-3 bg-white text-stone-700 border border-stone-200 rounded-xl font-medium hover:bg-stone-50 transition-colors"
                >
                  Fermer
                </button>
                <button
                  onClick={() => {
                    setShowEvaluationModal(false);
                    stopConsultation();
                  }}
                  className="px-6 py-3 bg-stone-900 text-white rounded-xl font-medium hover:bg-stone-800 transition-colors"
                >
                  Terminer et Sauvegarder
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

