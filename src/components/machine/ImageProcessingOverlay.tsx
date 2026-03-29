import { motion, AnimatePresence } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

interface ImageProcessingOverlayProps {
  imageUrl: string;
}

const ImageProcessingOverlay = ({ imageUrl }: ImageProcessingOverlayProps) => {
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.3 }}
      >
        <Card>
          <CardContent className="p-6 text-center">
            {/* Image container with scanning effect */}
            <div className="relative mx-auto mb-4 w-48 h-48 rounded-xl overflow-hidden shadow-lg border-2 border-primary/20">
              {/* The captured/uploaded image */}
              <img
                src={imageUrl}
                alt="Processing"
                className="w-full h-full object-cover"
              />
              
              {/* Scanning line overlay */}
              <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div 
                  className="absolute left-0 right-0 h-1 bg-gradient-to-b from-transparent via-primary to-transparent opacity-80"
                  style={{
                    animation: 'scan 2s linear infinite',
                  }}
                />
              </div>
              
              {/* Subtle overlay gradient */}
              <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-primary/5 pointer-events-none" />
              
              {/* Corner decorations */}
              <div className="absolute top-2 left-2 w-4 h-4 border-l-2 border-t-2 border-primary rounded-tl" />
              <div className="absolute top-2 right-2 w-4 h-4 border-r-2 border-t-2 border-primary rounded-tr" />
              <div className="absolute bottom-2 left-2 w-4 h-4 border-l-2 border-b-2 border-primary rounded-bl" />
              <div className="absolute bottom-2 right-2 w-4 h-4 border-r-2 border-b-2 border-primary rounded-br" />
            </div>
            
            {/* Loading indicator and text */}
            <div className="flex items-center justify-center gap-2 text-primary">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span className="font-medium">Analyzing image...</span>
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              Identifying material type
            </p>
          </CardContent>
        </Card>
      </motion.div>

      {/* CSS keyframe for scan animation */}
      <style>{`
        @keyframes scan {
          0% { top: -4px; }
          100% { top: 100%; }
        }
      `}</style>
    </AnimatePresence>
  );
};

export default ImageProcessingOverlay;
