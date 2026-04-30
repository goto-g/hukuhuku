import React from 'react';
import styles from './css/ImageCarousel.module.css';

interface ImageCarouselProps {
  top: number;
  left: number;
}

const ImageCarousel: React.FC<ImageCarouselProps> = ({ top, left }) => (
  <div className={styles.carousel} style={{ top, left }}>
    {[0, 101, 202].map((offset, i) => (
      <div key={i} className={styles.item} style={{ left: 14 + offset }} />
    ))}
  </div>
);

export default ImageCarousel;
