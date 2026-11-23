# frozen_string_literal: true

module Message
  class Component
    # Typing indicator bubble. Inside a thread, render it as the last child of the list with
    # hidden: true and drive it with the controller's showTyping() / hideTyping().
    #
    #   <%= render Message::Component::TypingComponent.new(name: "Olivia", hidden: true) %>
    class TypingComponent < ViewComponent::Base
      # @param name [String] Who is typing, read by screen readers ("Olivia is typing")
      # @param avatar [String] Optional avatar URL shown next to the bubble
      # @param gutter [Boolean] Keep an empty avatar-width gutter to line up with messages that have avatars
      # @param hidden [Boolean] Start hidden (thread usage)
      def initialize(name: nil, avatar: nil, gutter: false, hidden: false)
        super()
        @name = name
        @avatar = avatar
        @gutter = gutter
        @hidden = hidden
      end

      def label
        @name.present? ? "#{@name} is typing" : "Typing"
      end

      attr_reader :avatar

      def gutter?
        @gutter || @avatar.present?
      end

      def hidden?
        @hidden
      end
    end
  end
end
