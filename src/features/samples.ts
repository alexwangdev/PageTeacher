// One-tap samples so anyone (including judges without a book) can see the whole flow in seconds:
// a built-in textbook page skips the camera and goes straight to key points, quiz and the lesson;
// a sample topic opens the explainer and starts it immediately.
import { newPageId, savePage, type PageRecord } from '../data';

export const SAMPLE_TOPIC = 'How does HTTPS keep a connection private?';

// Original text written for this app (no third-party textbook content).
const SAMPLE_PAGE = {
  title: '3.2 The Water Cycle',
  text: [
    'Water on Earth moves continuously between the oceans, the atmosphere and the land. This movement is called the water cycle, and it is powered by energy from the Sun.',
    'Evaporation happens when the Sun heats water in oceans, lakes and rivers and turns it into water vapour. Plants also release water vapour from their leaves; this is called transpiration.',
    'As warm, moist air rises, it cools. The water vapour condenses into tiny droplets that form clouds. This change from gas to liquid is called condensation.',
    'When the droplets in a cloud join together and become too heavy, they fall back to the ground as rain, snow, sleet or hail. This is precipitation.',
    'Some of the water soaks into the ground and becomes groundwater, while the rest flows over the surface into streams and rivers and returns to the sea as run-off. Then the cycle begins again.',
  ].join('\n\n'),
  figures: ['Diagram: arrows from the ocean up to clouds (evaporation), across the sky (condensation), down to mountains (precipitation) and back to the sea (run-off).'],
};

/** Saves the sample as a normal page on the bookshelf. No photo and no AI call for the text. */
export async function createSamplePage(): Promise<PageRecord> {
  return savePage({
    id: newPageId(),
    title: SAMPLE_PAGE.title,
    textPath: 'standard',
    imagePath: '',
    extractMethod: 'sample',
    text: SAMPLE_PAGE.text,
    figures: SAMPLE_PAGE.figures,
    keyPoints: null,
    quiz: null,
    sources: { extract: null, keyPoints: null, quiz: null },
  });
}
