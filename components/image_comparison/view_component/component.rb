# frozen_string_literal: true

module ImageComparison
  # A before/after slider driven by the `image-comparison` Stimulus controller.
  #
  #   <%= render ImageComparison::Component.new(
  #         before_src: url_for(@post.before_photo), before_alt: "Kitchen before the renovation",
  #         after_src: url_for(@post.after_photo), after_alt: "Kitchen after the renovation",
  #         before_label: "Before", after_label: "After") %>
  #
  # The controller only writes `--position` on the root. The after layer is clipped with clip-path and the
  # divider moved with translate, both from that one property. Pass your own media with the `before` / `after`
  # slots (e.g. an image_tag with a variant): give it IMAGE_CLASSES so it fills the frame.
  class Component < ViewComponent::Base
    ORIENTATIONS = %i[horizontal vertical].freeze
    HANDLES = %i[circle grip].freeze

    # Classes for the before and after images. Use them on your own media in the before / after slots.
    IMAGE_CLASSES = "pointer-events-none absolute inset-0 size-full object-cover"

    ROOT_CLASSES = "group/compare relative isolate w-full overflow-hidden bg-neutral-200 select-none [--position:50%] " \
                   "[-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] dark:bg-neutral-800"

    # The grip has no ring of its own, so the focus ring goes on the frame.
    GRIP_FOCUS_CLASSES = "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-neutral-900 " \
                         "dark:has-[:focus-visible]:outline-white"

    INPUT_CLASSES = "pointer-events-none absolute inset-0 size-full appearance-none opacity-0"

    LABEL_CLASSES = "absolute rounded-full bg-black/45 px-2.5 py-1 text-xs font-medium text-white ring-1 ring-white/15 backdrop-blur-md"

    ORIENTATION_CLASSES = {
      horizontal: {
        root: "cursor-ew-resize touch-pan-y",
        after_layer: "absolute inset-0 [clip-path:inset(0_0_0_var(--position))] rtl:[clip-path:inset(0_var(--position)_0_0)]",
        divider: "pointer-events-none absolute inset-0 translate-x-(--position) rtl:-translate-x-(--position)",
        before_label: "start-3 top-3",
        after_label: "end-3 top-3"
      },
      vertical: {
        root: "cursor-ns-resize touch-pan-x",
        after_layer: "absolute inset-0 [clip-path:inset(var(--position)_0_0_0)]",
        divider: "pointer-events-none absolute inset-0 translate-y-(--position)",
        before_label: "start-3 top-3",
        after_label: "start-3 bottom-3"
      }
    }.freeze

    LINE_CLASSES = {
      circle: {
        horizontal: "absolute inset-y-0 start-0 -ms-px w-0.5 bg-white shadow-[0_0_8px_rgb(0_0_0/0.35)]",
        vertical: "absolute inset-x-0 top-0 -mt-px h-0.5 bg-white shadow-[0_0_8px_rgb(0_0_0/0.35)]"
      },
      grip: {
        horizontal: "absolute inset-y-0 start-0 -ms-px w-0.5 bg-white/90 shadow-[0_0_6px_rgb(0_0_0/0.3)]",
        vertical: "absolute inset-x-0 top-0 -mt-px h-0.5 bg-white/90 shadow-[0_0_6px_rgb(0_0_0/0.3)]"
      }
    }.freeze

    CIRCLE_HANDLE_CLASSES = "pointer-events-auto absolute top-1/2 left-1/2 flex size-10 -translate-1/2 items-center justify-center rounded-full " \
                            "bg-white text-neutral-800 shadow-[0_2px_12px_rgb(0_0_0/0.3)] ring-1 ring-black/5 transition-[scale,box-shadow] " \
                            "duration-200 ease-out group-hover/compare:scale-105 group-data-dragging/compare:scale-110 " \
                            "group-has-[:focus-visible]/compare:ring-2 group-has-[:focus-visible]/compare:ring-neutral-900 " \
                            "group-has-[:focus-visible]/compare:ring-offset-2 group-has-[:focus-visible]/compare:ring-offset-white " \
                            "motion-reduce:transition-none"

    GRIP_HANDLE_CLASSES = {
      horizontal: "pointer-events-auto absolute top-1/2 left-1/2 h-9 w-2 -translate-1/2 rounded-full bg-white shadow-[0_1px_8px_rgb(0_0_0/0.3)] " \
                  "ring-1 ring-black/5 transition-[height] duration-200 ease-out group-hover/compare:h-11 group-data-dragging/compare:h-12 " \
                  "motion-reduce:transition-none",
      vertical: "pointer-events-auto absolute top-1/2 left-1/2 h-2 w-9 -translate-1/2 rounded-full bg-white shadow-[0_1px_8px_rgb(0_0_0/0.3)] " \
                "ring-1 ring-black/5 transition-[width] duration-200 ease-out group-hover/compare:w-11 group-data-dragging/compare:w-12 " \
                "motion-reduce:transition-none"
    }.freeze

    ARROW_PATHS = {
      horizontal: '<path d="M7.5 6 3.5 10l4 4"></path><path d="m12.5 6 4 4-4 4"></path>',
      vertical: '<path d="M6 7.5 10 3.5l4 4"></path><path d="m6 12.5 4 4 4-4"></path>'
    }.freeze

    # Your own media for each side, instead of before_src / after_src. Give it IMAGE_CLASSES.
    renders_one :before
    renders_one :after

    # @param before_src [String] URL of the before image (under, revealed from the start edge or the top). Not needed with the before slot.
    # @param before_alt [String] Alt text of the before image. Required unless you use the before slot (pass "" only if it is decorative)
    # @param after_src [String] URL of the after image (clipped from the divider to the end). Not needed with the after slot.
    # @param after_alt [String] Alt text of the after image. Required unless you use the after slot
    # @param position [Numeric] Starting position in percent, the share of the before image that shows. Clamped to 0-100.
    # @param orientation [Symbol] :horizontal (side by side) or :vertical (top and bottom)
    # @param hover [Boolean] Follow the mouse while hovering instead of waiting for a drag
    # @param hint [Boolean] Nudge the handle once when the slider first scrolls into view
    # @param step [Numeric] Arrow key step in percent (Shift + Arrow and PageUp/PageDown move 10x)
    # @param before_label [String] Visible badge on the before image, also used in aria-valuetext ("60% original, 40% edited")
    # @param after_label [String] Visible badge on the after image, also used in aria-valuetext
    # @param show_labels [Boolean] false keeps the labels for screen readers only
    # @param aria_label [String] Accessible name of the slider. Defaults to "Before and after comparison" (or built from the labels)
    # @param handle [Symbol] :circle (round handle with arrows) or :grip (slim pill, focus ring on the frame)
    # @param aspect [String] Aspect ratio class of the frame
    # @param rounded [String] Corner radius class of the frame
    # @param before_image_classes [String] Extra classes for the before image, e.g. "grayscale"
    # @param after_image_classes [String] Extra classes for the after image
    # @param image_options [Hash] Extra attributes for both images (width, height, loading, srcset, sizes…)
    # @param before_image_options [Hash] Extra attributes for the before image only
    # @param after_image_options [Hash] Extra attributes for the after image only
    # @param classes [String] Extra classes for the frame
    # @param html [Hash] Extra attributes for the frame (id, data, aria…)
    def initialize(before_src: nil, before_alt: nil, after_src: nil, after_alt: nil, position: 50, orientation: :horizontal, hover: false, hint: false,
                   step: 1, before_label: nil, after_label: nil, show_labels: true, aria_label: nil, handle: :circle,
                   aspect: "aspect-3/2", rounded: "rounded-xl", before_image_classes: nil, after_image_classes: nil,
                   image_options: {}, before_image_options: {}, after_image_options: {}, classes: nil, html: {})
      super()
      @orientation = orientation.to_s.to_sym
      @handle = handle.to_s.to_sym
      raise ArgumentError, "orientation must be one of #{ORIENTATIONS.join(', ')}" unless ORIENTATIONS.include?(@orientation)
      raise ArgumentError, "handle must be one of #{HANDLES.join(', ')}" unless HANDLES.include?(@handle)

      @position = Float(position, exception: false)
      raise ArgumentError, "position must be a number from 0 to 100" if @position.nil? || !@position.finite?

      @position = @position.clamp(0.0, 100.0)
      @step = Float(step, exception: false)
      raise ArgumentError, "step must be a number greater than 0" if @step.nil? || !@step.finite? || !@step.positive?

      @before_src = before_src.presence
      @before_alt = before_alt
      @after_src = after_src.presence
      @after_alt = after_alt
      @hover = hover ? true : false
      @hint = hint ? true : false
      @before_label = before_label.presence
      @after_label = after_label.presence
      @show_labels = show_labels ? true : false
      @aria_label = aria_label.presence
      @aspect = aspect
      @rounded = rounded
      @before_image_classes = before_image_classes
      @after_image_classes = after_image_classes
      @image_options = image_options
      @before_image_options = before_image_options
      @after_image_options = after_image_options
      @classes = classes
      @html = html
    end

    def before_render
      raise ArgumentError, "before_src is required (or pass your own media with the before slot)" if @before_src.nil? && !before?
      raise ArgumentError, "after_src is required (or pass your own media with the after slot)" if @after_src.nil? && !after?
      raise ArgumentError, "before_alt is required (pass \"\" only for a decorative image)" if @before_alt.nil? && !before?
      raise ArgumentError, "after_alt is required (pass \"\" only for a decorative image)" if @after_alt.nil? && !after?
    end

    def root_attributes
      data = { controller: "image-comparison" }
      data[:image_comparison_position_value] = format_number(@position) unless @position == 50
      data[:image_comparison_orientation_value] = "vertical" if @orientation == :vertical
      data[:image_comparison_hover_value] = "true" if @hover
      data[:image_comparison_hint_value] = "true" if @hint
      data[:image_comparison_step_value] = format_number(@step) unless @step == 1
      data[:image_comparison_before_label_value] = @before_label.downcase if @before_label
      data[:image_comparison_after_label_value] = @after_label.downcase if @after_label

      # Inline --position wins over the [--position:50%] class, so the first paint matches the position.
      position_style = "--position: #{format_number(@position)}%" unless @position == 50
      style = [position_style, @html[:style]].compact.join("; ").presence

      @html.merge(
        class: [ROOT_CLASSES, @aspect, @rounded, ORIENTATION_CLASSES[@orientation][:root], (GRIP_FOCUS_CLASSES if @handle == :grip),
                @classes, @html[:class]].compact_blank.join(" "),
        style: style,
        data: data.merge(@html[:data] || {})
      ).compact
    end

    def before_media
      before? ? before : image(@before_src, @before_alt, @before_image_classes, @before_image_options)
    end

    def after_media
      after? ? after : image(@after_src, @after_alt, @after_image_classes, @after_image_options)
    end

    def label_badge(side)
      text = side == :before ? @before_label : @after_label
      return if text.nil? || !@show_labels

      tag.span(text, class: "#{LABEL_CLASSES} #{ORIENTATION_CLASSES[@orientation][:"#{side}_label"]}")
    end

    def after_layer_classes
      ORIENTATION_CLASSES[@orientation][:after_layer]
    end

    def input_attributes
      {
        type: "range", min: 0, max: 100, step: format_number(@step), value: @position.round, tabindex: 0,
        aria: { label: aria_label },
        data: { image_comparison_target: "input" },
        class: INPUT_CLASSES
      }
    end

    def divider_classes
      ORIENTATION_CLASSES[@orientation][:divider]
    end

    def line_classes
      LINE_CLASSES[@handle][@orientation]
    end

    def grip?
      @handle == :grip
    end

    def handle_classes
      grip? ? GRIP_HANDLE_CLASSES[@orientation] : CIRCLE_HANDLE_CLASSES
    end

    def arrow_paths
      ARROW_PATHS[@orientation].html_safe
    end

    private

    def aria_label
      return @aria_label if @aria_label
      return "Before and after comparison" unless @before_label && @after_label

      "#{@before_label.upcase_first} and #{@after_label.downcase} comparison"
    end

    def image(src, alt, extra_classes, side_options)
      options = @image_options.merge(side_options)
      attributes = { src: src, alt: alt, draggable: "false", loading: "lazy", decoding: "async" }.merge(options.except(:class))
      attributes[:class] = [IMAGE_CLASSES, extra_classes, options[:class]].compact_blank.join(" ")
      tag.img(**attributes)
    end

    def format_number(number)
      number == number.to_i ? number.to_i.to_s : number.to_s
    end
  end
end
